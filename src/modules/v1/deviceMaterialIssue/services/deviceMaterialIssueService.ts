import { Types, ClientSession } from 'mongoose';
import DeviceMaterialIssueModel from '../../../../models/deviceMaterialIssueModel';
import User from '../../../../models/userModal';
import NotificationModel, { NotificationType } from '../../../../models/notificationModel';
import {
  DeviceMaterialIssueStatus,
  DeviceMaterialIssueStatusType,
  DEVICE_MATERIAL_ISSUE_DEFAULT_SORT,
  DEVICE_MATERIAL_ISSUE_ROLE_PERMISSIONS,
  DEVICE_MATERIAL_ISSUE_STATUS_TRANSITIONS,
} from '../../../../constants/deviceMaterialIssue';
import { role, RoleType } from '../../../../constants/common';
import { createError } from '../../../../utils/createError';
import {
  emitDeviceMaterialIssueEvent,
  emitNotificationEvent,
} from '../../../../socket/socketManager';
import { getMrnPattern } from '../../../../services/mrnPatternService';
import {
  notifyStoreTeamOfDeviceRequest,
  notifyRequesterReadyForPickup,
  notifyRequesterRequestChanged,
} from './deviceMaterialIssueMailer';

const SECTION_KEY_MAP: Record<string, string> = {
  requester_snapshot: 'requester_snapshot',
  device_details: 'device_details',
  purpose: 'purpose',
  priority: 'priority',
  production: 'production',
  pickup: 'pickup',
  custom_fields: 'custom_fields',
};

const REQUESTER_EDITABLE_SECTIONS = [
  'requester_snapshot',
  'device_details',
  'purpose',
  'priority',
  'custom_fields',
];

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

const normalizeRoleName = (roleName: string) => {
  return roleName;
};

const collectRolePermissions = (roles: string[]) => {
  return roles.reduce(
    (acc, roleName) => {
      const normalized = normalizeRoleName(roleName);
      const rule = DEVICE_MATERIAL_ISSUE_ROLE_PERMISSIONS[normalized as RoleType];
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
      return acc;
    },
    {
      editSections: new Set<string>(),
      transitions: new Set<DeviceMaterialIssueStatusType>(),
      hasWildcard: false,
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

const assertRequestActive = (request?: any) => {
  if (request?.archived_on) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }
};

const createNotification = async ({
  userId,
  type,
  payload,
  actorId,
  session,
}: {
  userId?: Types.ObjectId;
  type?: NotificationType;
  payload: Record<string, unknown>;
  actorId?: Types.ObjectId;
  session?: ClientSession | null;
}) => {
  if (!userId || !type) {
    return;
  }

  const notifications = await NotificationModel.create(
    [
      {
        user: userId,
        type,
        payload,
        metadata: {
          created_by: actorId,
        },
      },
    ],
    { session: session ?? undefined }
  );

  const notification = Array.isArray(notifications) ? notifications[0] : notifications;

  emitNotificationEvent(userId.toString(), {
    id: resolveDocumentId(notification),
    type,
    payload,
  });
};

const buildUserDisplayName = (user: any): string | undefined => {
  if (!user) {
    return undefined;
  }
  const parts = [user.firstName, user.middleName, user.lastName]
    .map((value) => (typeof value === 'string' ? value.trim() : ''))
    .filter((value) => value.length > 0);
  if (parts.length > 0) {
    return parts.join(' ');
  }
  if (typeof user.emailId === 'string' && user.emailId.trim()) {
    return user.emailId.trim();
  }
  if (typeof user.contact === 'string' && user.contact.trim()) {
    return user.contact.trim();
  }
  return undefined;
};

const ensureStringId = (value: any): string | undefined => {
  if (!value) {
    return undefined;
  }
  if (typeof value === 'string') {
    return value;
  }
  if (value instanceof Types.ObjectId) {
    return value.toString();
  }
  if (typeof value === 'object' && value._id) {
    return ensureStringId(value._id);
  }
  return undefined;
};

const isSameObjectId = (valueA?: any, valueB?: any) => {
  const a = ensureStringId(valueA);
  const b = ensureStringId(valueB);
  return Boolean(a && b && a === b);
};

const normalizeToPlainObject = (doc: any) => {
  if (!doc) {
    return doc;
  }
  if (typeof doc.toObject === 'function') {
    return doc.toObject({ getters: true, virtuals: true });
  }
  return { ...doc };
};

const attachSignatureSnapshots = async <T>(input: T): Promise<T> => {
  if (!input) {
    return input;
  }

  const items = Array.isArray(input) ? input : [input];
  const normalized = items.map((doc) => normalizeToPlainObject(doc));

  const userIds = new Set<string>();
  normalized.forEach((doc: any) => {
    const requestedById = ensureStringId(doc.requested_by);
    if (requestedById) {
      userIds.add(requestedById);
    }
    const storeUserId = ensureStringId(doc.pickup?.store_signed_by);
    if (storeUserId) {
      userIds.add(storeUserId);
    }
  });

  const userMap = new Map<string, any>();
  if (userIds.size > 0) {
    const users = await User.find({ _id: { $in: Array.from(userIds) } })
      .select('firstName middleName lastName emailId contact signature')
      .lean({ getters: true });
    users.forEach((user) => {
      userMap.set(String(user._id), user);
    });
  }

  normalized.forEach((doc: any) => {
    const requestedById = ensureStringId(doc.requested_by);
    if (!doc.custom_fields || typeof doc.custom_fields !== 'object') {
      doc.custom_fields = {};
    }
    if (requestedById) {
      const requestedByUser = userMap.get(requestedById);
      const requestedSignaturePath = requestedByUser?.signature?.path ?? null;
      if (requestedSignaturePath) {
        doc.custom_fields.requested_by_signature_path = requestedSignaturePath;
        if (requestedByUser?.signature?.filename) {
          doc.custom_fields.requested_by_signature_filename = requestedByUser.signature.filename;
        }
      } else {
        doc.custom_fields.requested_by_signature_path = null;
        delete doc.custom_fields.requested_by_signature_filename;
      }

      if ((!doc.requester_snapshot?.name || !doc.requester_snapshot.name.trim()) && requestedByUser) {
        const name = buildUserDisplayName(requestedByUser);
        if (name) {
          doc.requester_snapshot = doc.requester_snapshot ?? {};
          doc.requester_snapshot.name = name;
        }
      }
    }

    doc.pickup = doc.pickup ?? {};
    const storeUserId = ensureStringId(doc.pickup.store_signed_by);
    if (storeUserId) {
      const storeUser = userMap.get(storeUserId);
      doc.pickup.store_signature_path = storeUser?.signature?.path ?? null;
      if ((!doc.pickup.store_signed_name || !doc.pickup.store_signed_name.trim()) && storeUser) {
        const name = buildUserDisplayName(storeUser);
        if (name) {
          doc.pickup.store_signed_name = name;
        }
      }
    } else {
      doc.pickup.store_signature_path = null;
    }
  });

  return (Array.isArray(input) ? normalized : normalized[0]) as T;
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
  session = null,
}: {
  payload: any;
  user: any;
  autoSubmit?: boolean;
  session?: ClientSession | null;
}) => {
  const requesterId = resolveObjectId(user?._id ?? (user as any)?.id);
  if (!requesterId) {
    throw createError('USER_ID_REQUIRED', 'Authenticated user is required to create a device/material issue request.');
  }

  const requesterName = [
    user?.firstName,
    user?.middleName,
    user?.lastName,
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  const { custom_fields, request_number, ...restPayload } = payload ?? {};
  const requestNumber = request_number ?? await getMrnPattern('deviceRequest', session);
  const signaturePath = user?.signature?.path;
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

  const requestDocs = await DeviceMaterialIssueModel.create([
    {
      ...restPayload,
      request_number: requestNumber,
      custom_fields: Object.keys(customFields).length ? customFields : undefined,
      status: autoSubmit
        ? DeviceMaterialIssueStatus.SUBMITTED
        : DeviceMaterialIssueStatus.DRAFT,
      requested_by: requesterId,
      created_by: requesterId,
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
          changed_by: requesterId as Types.ObjectId,
          override: false,
          notes: autoSubmit ? 'Request submitted' : 'Request drafted',
        },
      ],
    }
  ], { session: session ?? undefined });
  const request = Array.isArray(requestDocs) ? requestDocs[0] : requestDocs;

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

  if (!request.requested_by) {
    throw createError(
      'INVALID_INPUT',
      'Requester is required to create a device material issue request.'
    );
  }

  if (autoSubmit) {
    await createNotification({
      userId: request.requested_by,
      type: 'DEVICE_REQUEST_SUBMITTED',
      payload: {
        requestId,
        status: request.status,
        priority: request.priority,
        request_number: request.request_number,
      },
      actorId: resolveObjectId(user?._id),
      session,
    });

    await notifyStoreTeamOfDeviceRequest(request);
  }

  return attachSignatureSnapshots(request);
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

  const result = await (DeviceMaterialIssueModel as any).paginate(payload, condition);
  const listWithSignatures = await attachSignatureSnapshots(result.list ?? []);
  return {
    ...result,
    list: listWithSignatures,
  };
};

export const getDeviceMaterialIssueById = async (id: string) => {
  if (!id) {
    throw createError('DEVICE_REQUEST_ID_REQUIRED');
  }

  const request = await DeviceMaterialIssueModel.findOne({ _id: id, archived_on: null })
    .populate('requested_by', 'firstName lastName emailId role')
    .populate('pickup.issued_by', 'firstName lastName emailId role')
    .populate('status_history.changed_by', 'firstName lastName emailId role');

  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }

  assertRequestActive(request);

  return attachSignatureSnapshots(request);
};

export const updateDeviceMaterialIssue = async ({
  id,
  updates,
  user,
  session = null,
}: {
  id: string;
  updates: Record<string, any>;
  user: any;
  session?: ClientSession | null;
}) => {
  const query = DeviceMaterialIssueModel.findById(id);
  if (session) {
    query.session(session);
  }
  const request = await query;
  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }

  assertRequestActive(request);

  const roles = resolveRoles(user);
  const isSuperAdmin = roles.includes(role.super_admin);
  const isRequester = isSameObjectId(request.requested_by, user?._id ?? (user as any)?.id);
  const statusAllowsRequesterEdit =
    request.status === DeviceMaterialIssueStatus.SUBMITTED ||
    request.status === DeviceMaterialIssueStatus.DRAFT;

  if (!isSuperAdmin) {
    if (!isRequester) {
      throw createError(
        'ACCESS_DENIED_TO_UPDATE_DEVICE_REQUEST',
        'Only the submitter or a super admin can update this request.',
      );
    }
    if (!statusAllowsRequesterEdit) {
      throw createError(
        'DEVICE_REQUEST_LOCKED',
        'This request cannot be edited after it moves beyond Submitted.',
      );
    }
  }

  const permissions = collectRolePermissions(roles);
  if (isRequester && statusAllowsRequesterEdit) {
    REQUESTER_EDITABLE_SECTIONS.forEach((section) => permissions.editSections.add(section));
  }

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

  await request.save({ session: session ?? undefined });
  const requestId = resolveDocumentId(request);
  if (requestId) {
    const eventPayload = {
      requestId,
      status: request.status,
    };
    emitDeviceMaterialIssueEvent('device-issue:updated', eventPayload);
  }

  await notifyRequesterRequestChanged({
    request,
    action: 'updated',
    actor: user,
  });

  return attachSignatureSnapshots(request);
};

export const deleteDeviceMaterialIssue = async ({
  id,
  user,
  session = null,
}: {
  id: string;
  user: any;
  session?: ClientSession | null;
}) => {
  const query = DeviceMaterialIssueModel.findById(id);
  if (session) {
    query.session(session);
  }
  const request = await query;
  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }

  assertRequestActive(request);

  const roles = resolveRoles(user);
  const isSuperAdmin = roles.includes(role.super_admin);
  const isRequester = isSameObjectId(request.requested_by, user?._id ?? (user as any)?.id);
  const statusAllowsDelete =
    request.status === DeviceMaterialIssueStatus.SUBMITTED ||
    request.status === DeviceMaterialIssueStatus.DRAFT;

  if (!isSuperAdmin) {
    if (!isRequester) {
      throw createError(
        'ACCESS_DENIED_TO_DELETE_DEVICE_REQUEST',
        'Only the submitter or a super admin can delete this request.',
      );
    }
    if (!statusAllowsDelete) {
      throw createError(
        'DEVICE_REQUEST_CANNOT_BE_DELETED',
        'This request cannot be deleted after it is processed by the store.',
      );
    }
  }

  request.archived_on = new Date();
  request.updated_by = resolveObjectId(user?._id);

  await request.save({ session: session ?? undefined });

  const requestId = resolveDocumentId(request);
  if (requestId) {
    emitDeviceMaterialIssueEvent('device-issue:updated', {
      requestId,
      status: request.status,
    });
  }

  await notifyRequesterRequestChanged({
    request,
    action: 'deleted',
    actor: user,
  });

  return attachSignatureSnapshots(request);
};

export const prepareDeviceMaterialIssueForPickup = async ({
  id,
  batchNumber,
  user,
  session = null,
}: {
  id: string;
  batchNumber: string;
  user: any;
  session?: ClientSession | null;
}) => {
  const query = DeviceMaterialIssueModel.findById(id);
  if (session) {
    query.session(session);
  }
  const request = await query;
  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }
  assertRequestActive(request);
  const previousStatus = request.status as DeviceMaterialIssueStatusType;

  const roles = resolveRoles(user);
  const permissions = collectRolePermissions(roles);

  assertSectionPermission(permissions, 'production');
  assertSectionPermission(permissions, 'pickup');

  if (!user?.signature?.path) {
    throw createError(
      'INVALID_INPUT',
      'A stored signature is required to sign off this request.',
    );
  }

  request.set('production.batch_number', batchNumber);

  request.pickup = request.pickup ?? {};
  request.pickup.store_signed_by = resolveObjectId(user?._id);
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
  await request.save({ session: session ?? undefined });

  const requestId = resolveDocumentId(request);
  const statusChangedToReady =
    previousStatus !== DeviceMaterialIssueStatus.READY_FOR_PICKUP &&
    request.status === DeviceMaterialIssueStatus.READY_FOR_PICKUP;
  const actorId = resolveObjectId(user?._id);

  if (requestId) {
    emitDeviceMaterialIssueEvent('device-issue:updated', {
      requestId,
      status: request.status,
    });
  }

  if (statusChangedToReady) {
    await createNotification({
      userId: request.requested_by,
      type: 'DEVICE_REQUEST_STATUS_CHANGED',
      payload: {
        requestId,
        status: request.status,
        notes: `Batch number ${batchNumber} recorded by store.`,
      },
      actorId,
      session,
    });

    await createNotification({
      userId: request.requested_by,
      type: 'DEVICE_REQUEST_READY_FOR_PICKUP',
      payload: {
        requestId,
        status: request.status,
        batch_number: batchNumber,
        request_number: request.request_number,
      },
      actorId,
      session,
    });

    await notifyRequesterReadyForPickup(request, batchNumber);
  }

  return attachSignatureSnapshots(request);
};

const canTransition = (
  currentStatus: DeviceMaterialIssueStatusType,
  nextStatus: DeviceMaterialIssueStatusType,
  allowedStatuses: Set<DeviceMaterialIssueStatusType>,
) => {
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
  session = null,
}: {
  id: string;
  newStatus: DeviceMaterialIssueStatusType;
  user: any;
  notes?: string;
  session?: ClientSession | null;
}) => {
  const query = DeviceMaterialIssueModel.findById(id);
  if (session) {
    query.session(session);
  }
  const request = await query;
  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }
  assertRequestActive(request);

  if (request.status === newStatus) {
    return attachSignatureSnapshots(request);
  }

  const roles = resolveRoles(user);
  const permissions = collectRolePermissions(roles);

  if (
    !canTransition(
      request.status as DeviceMaterialIssueStatusType,
      newStatus,
      permissions.transitions,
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
  });

  await request.save({ session: session ?? undefined });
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
      request_number: request.request_number,
    },
    actorId: resolveObjectId(user?._id),
    session,
  });

  if (newStatus === DeviceMaterialIssueStatus.READY_FOR_PICKUP) {
    await createNotification({
      userId: request.requested_by,
      type: 'DEVICE_REQUEST_READY_FOR_PICKUP',
      payload: {
        requestId,
        status: request.status,
        request_number: request.request_number,
      },
      actorId: resolveObjectId(user?._id),
      session,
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
        request_number: request.request_number,
      },
      actorId: resolveObjectId(user?._id),
      session,
    });
  }

  return attachSignatureSnapshots(request);
};

export const recordRecipientSignature = async ({
  id,
  signature,
  user,
  session = null,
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
  session?: ClientSession | null;
}) => {
  const query = DeviceMaterialIssueModel.findById(id);
  if (session) {
    query.session(session);
  }
  const request = await query;
  if (!request) {
    throw createError('DEVICE_REQUEST_NOT_FOUND');
  }
  assertRequestActive(request);

  if (
    request.status === DeviceMaterialIssueStatus.READY_FOR_PICKUP ||
    request.status === DeviceMaterialIssueStatus.ISSUED
  ) {
    const headRequest = await DeviceMaterialIssueModel.findOne({
      status: DeviceMaterialIssueStatus.READY_FOR_PICKUP,
    })
      .sort({ 'pickup.fifo_position': 1, created_at: 1 })
      .select('_id pickup.fifo_position')
      .session(session ?? null);

    if (
      headRequest &&
      headRequest._id.toString() !== request._id.toString() &&
      request.status !== DeviceMaterialIssueStatus.ISSUED
    ) {
      throw createError(
        'FIFO_OVERRIDE_NOT_ALLOWED',
        'A previous request is waiting to be issued. Process requests in order.',
      );
    }
  } else {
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

  markProgressTimestamp(request, DeviceMaterialIssueStatus.ISSUED);
  request.status = DeviceMaterialIssueStatus.ISSUED;
  request.status_history = request.status_history || [];
  request.status_history.push({
    status: DeviceMaterialIssueStatus.ISSUED,
    changed_by: resolveObjectId(user?._id),
    notes: 'Device issued to recipient',
  });

  await request.save({ session: session ?? undefined });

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
      request_number: request.request_number,
    },
    actorId: resolveObjectId(user?._id),
    session,
  });

  return attachSignatureSnapshots(request);
};

export const getNextReadyForPickup = async () => {
  return DeviceMaterialIssueModel.findOne({
    status: DeviceMaterialIssueStatus.READY_FOR_PICKUP,
    archived_on: null,
  })
    .sort({ 'pickup.fifo_position': 1, created_at: 1 })
    .select('request_number pickup.fifo_position status');
};
