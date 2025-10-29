import { Types } from 'mongoose';
import DeviceMaterialIssueModel from '../../../../models/deviceMaterialIssueModel';
import NotificationModel, { NotificationType } from '../../../../models/notificationModel';
import {
  DeviceMaterialIssueStatus,
  DeviceMaterialIssueStatusType,
  DEVICE_MATERIAL_ISSUE_DEFAULT_SORT,
  DEVICE_MATERIAL_ISSUE_ROLE_PERMISSIONS,
  DEVICE_MATERIAL_ISSUE_STATUS_TRANSITIONS,
} from '../../../../constants/deviceMaterialIssue';
import { RoleType } from '../../../../constants/common';
import { createError } from '../../../../utils/createError';
import {
  emitDeviceMaterialIssueEvent,
  emitNotificationEvent,
} from '../../../../socket/socketManager';

const SECTION_KEY_MAP: Record<string, string> = {
  requester_snapshot: 'requester_snapshot',
  device_details: 'device_details',
  purpose: 'purpose',
  priority: 'priority',
  production: 'production',
  approval: 'approval',
  pickup: 'pickup',
  quality_checks: 'quality_checks',
  custom_fields: 'custom_fields',
  attachments: 'attachments',
};

const STATUS_TO_PROGRESS_KEY: Partial<Record<DeviceMaterialIssueStatusType, string>> = {
  SUBMITTED: 'submitted_at',
  UNDER_REVIEW: 'reviewed_at',
  APPROVED: 'approved_at',
  IN_PRODUCTION: 'production_started_at',
  READY_FOR_PICKUP: 'ready_for_pickup_at',
  ISSUED: 'issued_at',
  CLOSED: 'closed_at',
  REJECTED: 'rejected_at',
};

const resolveRoles = (user: any): string[] => {
  if (!user) {
    return [];
  }
  if (Array.isArray(user.role)) {
    return user.role.filter(Boolean);
  }
  if (typeof user.role === 'string') {
    return [user.role];
  }
  return [];
};

const collectRolePermissions = (roles: string[]) => {
  return roles.reduce(
    (acc, roleName) => {
      const rule = DEVICE_MATERIAL_ISSUE_ROLE_PERMISSIONS[roleName as RoleType];
      if (!rule) {
        return acc;
      }

      if (rule.edit.includes('*') || rule.view.includes('*')) {
        acc.hasWildcard = true;
      }

      rule.edit.forEach((section: string) => acc.editSections.add(section));
      rule.transitions.forEach((transition: DeviceMaterialIssueStatusType) =>
        acc.transitions.add(transition),
      );

      if (rule.override) {
        acc.canOverride = true;
      }
      return acc;
    },
    {
      editSections: new Set<string>(),
      transitions: new Set<DeviceMaterialIssueStatusType>(),
      hasWildcard: false,
      canOverride: false,
    },
  );
};

const resolveDocumentId = (doc: any): string | undefined => {
  const rawId = doc?._id ?? doc?.id;
  if (!rawId) {
    return undefined;
  }
  if (typeof rawId === 'string') {
    return rawId;
  }
  if (typeof rawId.toString === 'function') {
    return rawId.toString();
  }
  return undefined;
};

const createNotification = async ({
  userId,
  type,
  payload,
  actorId,
}: {
  userId?: Types.ObjectId;
  type: NotificationType;
  payload: Record<string, unknown>;
  actorId?: Types.ObjectId;
}) => {
  if (!userId) {
    return;
  }

  const notification = await NotificationModel.create({
    user: userId,
    type,
    payload,
    metadata: {
      created_by: actorId,
    },
  });

  emitNotificationEvent(userId.toString(), {
    id: resolveDocumentId(notification),
    type,
    payload,
  });
};

const assertSectionPermission = (
  allowedSections: {
    editSections: Set<string>;
    hasWildcard: boolean;
  },
  section: string,
) => {
  if (allowedSections.hasWildcard) {
    return;
  }
  if (!allowedSections.editSections.has(section)) {
    throw createError(
      'INVALID_INPUT',
      `You are not allowed to update section "${section}".`,
    );
  }
};

const resolveSectionName = (key: string) => SECTION_KEY_MAP[key] ?? key;

const resolveObjectId = (value: string | Types.ObjectId | undefined | null) => {
  if (!value) {
    return undefined;
  }
  if (value instanceof Types.ObjectId) {
    return value;
  }
  if (Types.ObjectId.isValid(value)) {
    return new Types.ObjectId(value);
  }
  return undefined;
};

const markProgressTimestamp = (
  doc: any,
  status: DeviceMaterialIssueStatusType,
) => {
  const key = STATUS_TO_PROGRESS_KEY[status];
  if (!key) {
    return;
  }
  if (!doc.progress_metadata) {
    doc.progress_metadata = {};
  }
  doc.progress_metadata[key] = new Date();
};

export const createDeviceMaterialIssue = async ({
  payload,
  user,
  autoSubmit = false,
}: {
  payload: any;
  user: any;
  autoSubmit?: boolean;
}) => {
  const requesterName = [
    user?.firstName,
    user?.middleName,
    user?.lastName,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  const { custom_fields, ...restPayload } = payload ?? {};
  const signaturePath = user?.signature?.path;
  const signatureFilename = user?.signature?.filename;
  const capturedAt = new Date();

  if (!signaturePath) {
    throw createError(
      'INVALID_INPUT',
      'A stored signature is required to submit a device material issue request.',
    );
  }

  const customFields: Record<string, any> = {
    ...(custom_fields ?? {}),
  };

  if (requesterName) {
    customFields.requested_by_name = requesterName;
  }
  customFields.requested_by_signed_at = capturedAt;

  if (signaturePath) {
    customFields.requested_by_signature_path = signaturePath;
    if (signatureFilename) {
      customFields.requested_by_signature_filename = signatureFilename;
    }
  }

  const request = await DeviceMaterialIssueModel.create({
    ...restPayload,
    custom_fields: Object.keys(customFields).length ? customFields : undefined,
    status: autoSubmit
      ? DeviceMaterialIssueStatus.SUBMITTED
      : DeviceMaterialIssueStatus.DRAFT,
    requested_by: resolveObjectId(user?._id),
    created_by: resolveObjectId(user?._id),
    requester_snapshot: {
      name: payload?.requester_snapshot?.name ?? requesterName,
      department: payload?.requester_snapshot?.department ?? '',
      contact_number:
        payload?.requester_snapshot?.contact_number ?? user?.contact ?? '',
      email:
        payload?.requester_snapshot?.email ??
        user?.emailId ??
        payload?.requester_snapshot?.email,
      employee_id: payload?.requester_snapshot?.employee_id ?? '',
    },
    status_history: [
      {
        status: autoSubmit
          ? DeviceMaterialIssueStatus.SUBMITTED
          : DeviceMaterialIssueStatus.DRAFT,
        changed_by: resolveObjectId(user?._id) as Types.ObjectId,
        override: false,
        notes: autoSubmit ? 'Request submitted' : 'Request drafted',
      },
    ],
  });

  if (autoSubmit) {
    markProgressTimestamp(request, DeviceMaterialIssueStatus.SUBMITTED);
  }

  const requestId = resolveDocumentId(request);
  if (requestId) {
    emitDeviceMaterialIssueEvent('device-issue:created', {
      requestId,
      status: request.status,
    });
  }

  if (autoSubmit) {
    await createNotification({
      userId: request.requested_by,
      type: 'DEVICE_REQUEST_SUBMITTED',
      payload: {
        requestId,
        status: request.status,
        priority: request.priority,
      },
      actorId: resolveObjectId(user?._id),
    });
  }

  return request;
};

export const listDeviceMaterialIssues = async (query: any = {}, user?: any) => {
  const payload = {
    ...DEVICE_MATERIAL_ISSUE_DEFAULT_SORT,
    ...query,
  };

  const condition: Record<string, any> = { archived_on: null };

  if (query.status) {
    condition.status = query.status;
  }

  if (query.priority) {
    condition.priority = query.priority;
  }

  if (query.requested_by) {
    condition.requested_by = query.requested_by;
  }

  if (user) {
    const roles = resolveRoles(user);
    if (!roles.includes('super-admin')) {
      // Non super-admins should only see their own drafts
      if (payload.status === DeviceMaterialIssueStatus.DRAFT) {
        condition.requested_by = resolveObjectId(user?._id);
      }
    }
  }

  return (DeviceMaterialIssueModel as any).paginate(payload, condition);
};

export const getDeviceMaterialIssueById = async (id: string) => {
  if (!id) {
    throw createError('DEVICE_REQUEST_ID_REQUIRED');
  }

  const request = await DeviceMaterialIssueModel.findById(id)
    .populate('requested_by', 'firstName lastName emailId role')
    .populate('production.assigned_to', 'firstName lastName emailId role')
    .populate('approval.approved_by', 'firstName lastName emailId role')
    .populate('pickup.issued_by', 'firstName lastName emailId role')
    .populate('status_history.changed_by', 'firstName lastName emailId role');

  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }

  return request;
};

export const updateDeviceMaterialIssue = async ({
  id,
  updates,
  user,
}: {
  id: string;
  updates: Record<string, any>;
  user: any;
}) => {
  const request = await DeviceMaterialIssueModel.findById(id);
  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }

  const roles = resolveRoles(user);
  const permissions = collectRolePermissions(roles);

  Object.entries(updates || {}).forEach(([key, value]) => {
    if (key === 'status') {
      return;
    }

    const section = resolveSectionName(key);
    assertSectionPermission(permissions, section);

    if (section === 'priority') {
      request.priority = value;
      return;
    }

    request.set(key, value);
  });

  request.updated_by = resolveObjectId(user?._id);

  await request.save();
  const requestId = resolveDocumentId(request);
  if (requestId) {
    emitDeviceMaterialIssueEvent('device-issue:updated', {
      requestId,
      status: request.status,
    });
  }
  return request;
};

export const prepareDeviceMaterialIssueForPickup = async ({
  id,
  batchNumber,
  user,
}: {
  id: string;
  batchNumber: string;
  user: any;
}) => {
  const request = await DeviceMaterialIssueModel.findById(id);
  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }

  const roles = resolveRoles(user);
  const permissions = collectRolePermissions(roles);

  assertSectionPermission(permissions, 'production');
  assertSectionPermission(permissions, 'pickup');

  const signaturePath = user?.signature?.path;
  if (!signaturePath) {
    throw createError(
      'INVALID_INPUT',
      'A stored signature is required to sign off this request.',
    );
  }

  request.set('production.batch_number', batchNumber);

  request.pickup = request.pickup ?? {};
  request.pickup.store_signed_by = resolveObjectId(user?._id);
  request.pickup.store_signature_path = signaturePath;
  request.pickup.store_signed_at = new Date();
  request.pickup.store_signed_name = [
    user?.firstName,
    user?.middleName,
    user?.lastName,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();
  request.pickup.issued_by = resolveObjectId(user?._id);
  request.pickup.issued_at = new Date();

  if (request.status !== DeviceMaterialIssueStatus.READY_FOR_PICKUP) {
    const now = new Date();
    request.status_history = request.status_history ?? [];
    request.status_history.push({
      status: DeviceMaterialIssueStatus.READY_FOR_PICKUP,
      changed_at: now,
      changed_by: resolveObjectId(user?._id),
      notes: `Batch number ${batchNumber} recorded by store.`,
      override: false,
    });
    request.status = DeviceMaterialIssueStatus.READY_FOR_PICKUP;
    markProgressTimestamp(request, DeviceMaterialIssueStatus.READY_FOR_PICKUP);
    request.pickup.fifo_position = request.pickup.fifo_position ?? now.getTime();
  }

  request.updated_by = resolveObjectId(user?._id);
  await request.save();

  const requestId = resolveDocumentId(request);
  if (requestId) {
    emitDeviceMaterialIssueEvent('device-issue:updated', {
      requestId,
      status: request.status,
    });
  }

  return request;
};

const canTransition = (
  currentStatus: DeviceMaterialIssueStatusType,
  nextStatus: DeviceMaterialIssueStatusType,
  allowedStatuses: Set<DeviceMaterialIssueStatusType>,
  override: boolean,
) => {
  if (override) {
    return true;
  }

  const allowedNext = DEVICE_MATERIAL_ISSUE_STATUS_TRANSITIONS[currentStatus];
  return (
    allowedStatuses.has(nextStatus) && allowedNext?.includes(nextStatus) === true
  );
};

const applyStatusSideEffects = (
  request: any,
  nextStatus: DeviceMaterialIssueStatusType,
) => {
  markProgressTimestamp(request, nextStatus);

  if (
    nextStatus === DeviceMaterialIssueStatus.READY_FOR_PICKUP &&
    !request.pickup?.fifo_position
  ) {
    const readyAt = request.progress_metadata?.ready_for_pickup_at ?? new Date();
    request.pickup = request.pickup ?? {};
    request.pickup.fifo_position =
      request.pickup.fifo_position ?? readyAt.getTime();
  }

  if (nextStatus === DeviceMaterialIssueStatus.ISSUED) {
    request.pickup = request.pickup ?? {};
    request.pickup.issued_at =
      request.pickup.issued_at ?? request.progress_metadata?.issued_at ?? new Date();
  }
};

export const transitionDeviceMaterialIssueStatus = async ({
  id,
  newStatus,
  user,
  notes,
  override = false,
}: {
  id: string;
  newStatus: DeviceMaterialIssueStatusType;
  user: any;
  notes?: string;
  override?: boolean;
}) => {
  const request = await DeviceMaterialIssueModel.findById(id);
  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }

  if (request.status === newStatus) {
    return request;
  }

  const roles = resolveRoles(user);
  const permissions = collectRolePermissions(roles);

  if (override && !permissions.canOverride) {
    throw createError('FIFO_OVERRIDE_NOT_ALLOWED');
  }

  if (
    !canTransition(
      request.status as DeviceMaterialIssueStatusType,
      newStatus,
      permissions.transitions,
      override,
    )
  ) {
    throw createError('INVALID_DEVICE_STATUS_TRANSITION');
  }

  if (
    newStatus === DeviceMaterialIssueStatus.ISSUED &&
    !request.recipient?.signed_at
  ) {
    throw createError('DEVICE_SIGNATURE_REQUIRED');
  }

  request.status = newStatus as DeviceMaterialIssueStatus;
  applyStatusSideEffects(request, newStatus);

  request.status_history = request.status_history || [];
  request.status_history.push({
    status: newStatus as DeviceMaterialIssueStatus,
    changed_by: resolveObjectId(user?._id),
    notes,
    override,
  });

  await request.save();
  await request.populate('status_history.changed_by', 'firstName lastName emailId role');

  const requestId = resolveDocumentId(request);
  if (requestId) {
    emitDeviceMaterialIssueEvent('device-issue:status-changed', {
      requestId,
      status: request.status,
    });
  }

  await createNotification({
    userId: request.requested_by,
    type: 'DEVICE_REQUEST_STATUS_CHANGED',
    payload: {
      requestId,
      status: request.status,
      notes,
    },
    actorId: resolveObjectId(user?._id),
  });

  if (newStatus === DeviceMaterialIssueStatus.READY_FOR_PICKUP) {
    await createNotification({
      userId: request.requested_by,
      type: 'DEVICE_REQUEST_READY_FOR_PICKUP',
      payload: {
        requestId,
        status: request.status,
        scheduled_for: request.pickup?.scheduled_for,
      },
      actorId: resolveObjectId(user?._id),
    });
  }

  if (newStatus === DeviceMaterialIssueStatus.ISSUED) {
    await createNotification({
      userId: request.requested_by,
      type: 'DEVICE_REQUEST_ISSUED',
      payload: {
        requestId,
        status: request.status,
        issued_at: request.pickup?.issued_at,
      },
      actorId: resolveObjectId(user?._id),
    });
  }

  return request;
};

export const addAttachment = async ({
  id,
  attachment,
  user,
}: {
  id: string;
  attachment: {
    filename: string;
    path: string;
    description?: string;
  };
  user: any;
}) => {
  const request = await DeviceMaterialIssueModel.findById(id);
  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }

  request.attachments = request.attachments || [];
  request.attachments.push({
    ...attachment,
    uploaded_by: resolveObjectId(user?._id),
    uploaded_at: new Date(),
  });

  request.updated_by = resolveObjectId(user?._id);
  await request.save();
  return request.attachments[request.attachments.length - 1];
};

export const removeAttachment = async ({
  id,
  path,
}: {
  id: string;
  path: string;
}) => {
  const request = await DeviceMaterialIssueModel.findById(id);
  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }

  const remainingAttachments = (request.attachments || []).filter(
    (file: any) => file.path !== path,
  );
  request.set('attachments', remainingAttachments);
  await request.save();
  return true;
};

export const recordRecipientSignature = async ({
  id,
  signature,
  user,
  override = false,
  overrideReason,
}: {
  id: string;
  signature: {
    name?: string;
    acknowledgement?: string;
    signature_path?: string;
    metadata?: {
      device_id?: string;
      ip_address?: string;
      user_agent?: string;
    };
  };
  user: any;
  override?: boolean;
  overrideReason?: string;
}) => {
  const request = await DeviceMaterialIssueModel.findById(id);
  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }

  const roles = resolveRoles(user);
  const permissions = collectRolePermissions(roles);

  if (
    request.status === DeviceMaterialIssueStatus.READY_FOR_PICKUP ||
    request.status === DeviceMaterialIssueStatus.ISSUED
  ) {
    const headRequest = await DeviceMaterialIssueModel.findOne({
      status: DeviceMaterialIssueStatus.READY_FOR_PICKUP,
    })
      .sort({ 'pickup.fifo_position': 1, created_at: 1 })
      .select('_id pickup.fifo_position');

    if (
      headRequest &&
      headRequest._id.toString() !== request._id.toString() &&
      !override
    ) {
      throw createError('FIFO_OVERRIDE_NOT_ALLOWED');
    }

    if (override && !permissions.canOverride) {
      throw createError('FIFO_OVERRIDE_NOT_ALLOWED');
    }
  } else if (!permissions.canOverride) {
    throw createError(
      'INVALID_DEVICE_STATUS_TRANSITION',
      'Request must be ready for pickup before signing.',
    );
  }

  const resolvedSignaturePath =
    signature.signature_path ?? user?.signature?.path;
  if (!resolvedSignaturePath) {
    throw createError(
      'INVALID_INPUT',
      'A stored signature is required to confirm receipt.',
    );
  }

  const resolvedName =
    signature.name?.trim() ||
    [user?.firstName, user?.middleName, user?.lastName]
      .filter(Boolean)
      .join(' ')
      .trim();

  request.recipient = {
    signed_by: resolveObjectId(user?._id),
    name: resolvedName,
    acknowledgement: signature.acknowledgement,
    signature_path: resolvedSignaturePath,
    signed_at: new Date(),
    metadata: signature.metadata,
  };

  request.pickup = request.pickup ?? {};
  request.pickup.issued_by =
    request.pickup.issued_by ?? resolveObjectId(user?._id);
  request.pickup.issued_at = request.pickup.issued_at ?? new Date();
  if (override && overrideReason) {
    request.pickup.override_reason = overrideReason;
  }

  markProgressTimestamp(request, DeviceMaterialIssueStatus.ISSUED);
  request.status = DeviceMaterialIssueStatus.ISSUED;
  request.status_history = request.status_history || [];
  request.status_history.push({
    status: DeviceMaterialIssueStatus.ISSUED,
    changed_by: resolveObjectId(user?._id),
    notes: overrideReason ?? 'Device issued to recipient',
    override,
  });

  await request.save();

  const requestId = resolveDocumentId(request);
  if (requestId) {
    emitDeviceMaterialIssueEvent('device-issue:issued', {
      requestId,
      status: request.status,
    });
  }

  await createNotification({
    userId: request.requested_by,
    type: 'DEVICE_REQUEST_ISSUED',
    payload: {
      requestId,
      status: request.status,
      issued_at: request.pickup?.issued_at,
    },
    actorId: resolveObjectId(user?._id),
  });

  return request;
};

export const getNextReadyForPickup = async () => {
  return DeviceMaterialIssueModel.findOne({
    status: DeviceMaterialIssueStatus.READY_FOR_PICKUP,
  })
    .sort({ 'pickup.fifo_position': 1, created_at: 1 })
    .select('request_number pickup.fifo_position status');
};
