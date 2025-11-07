import { Types } from 'mongoose';
import NotificationModel, { NotificationType } from '../../../../models/notificationModel';
import { ComplaintModel } from '../../../../models/complaintModel';
import { buildDeadlineMetadata } from '../../../../utils/complaintHelpers';
import { emitNotificationEvent } from '../../../../socket/socketManager';
import { createError } from '../../../../utils/createError';

type DeadlineStage = 'investigation' | 'closure';
type DeadlineSummary = {
  startDate: string | null;
  dueDate: string | null;
  workingDaysAllotted: number;
  workingDaysUsed: number;
  workingDaysRemaining: number | null;
  overdueBy: number | null;
  status: 'not_started' | 'on_track' | 'due_soon' | 'overdue';
};
type DeadlineMetadata = {
  investigation?: DeadlineSummary;
  closure?: DeadlineSummary;
};

const ACTIVE_COMPLAINT_STATUSES = ['SUBMITTED', 'UNDER_INVESTIGATION', 'RESOLVED'];
const SLA_NOTIFICATION_TYPES: NotificationType[] = ['COMPLAINT_OVERDUE', 'INVESTIGATION_OVERDUE'];

const resolveObjectId = (value?: string | null) => (
  value && Types.ObjectId.isValid(value) ? new Types.ObjectId(value) : null
);

const toIdString = (value: any): string | undefined => {
  if (!value) return undefined;
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value?._id) {
    return typeof value._id.toString === 'function' ? value._id.toString() : undefined;
  }
  return typeof value.toString === 'function' ? value.toString() : undefined;
};

const buildAlertKey = (type: NotificationType, complaintId?: string | null, stage?: DeadlineStage) =>
  [type, complaintId ?? '', stage ?? 'default'].join(':');

type OverdueAlert = {
  key: string;
  type: NotificationType;
  stage?: DeadlineStage;
  complaintId: Types.ObjectId;
  payload: {
    complaint_number?: string;
    stage?: DeadlineStage;
    overdueBy?: number;
    dueDate?: string | null;
  };
};

const upsertSlaNotification = async (
  userId: string,
  userObjectId: Types.ObjectId,
  alert: OverdueAlert
) => {
  const filter: Record<string, any> = {
    user: userObjectId,
    type: alert.type,
    complaint: alert.complaintId,
  };

  if (alert.stage) {
    filter['payload.stage'] = alert.stage;
  }

  const payload = {
    complaint_number: alert.payload.complaint_number,
    stage: alert.stage,
    overdueBy: alert.payload.overdueBy,
    dueDate: alert.payload.dueDate,
  };

  const existing = await NotificationModel.findOne(filter);
  if (existing) {
    const wasRead = Boolean(existing.read_at);
    const overdueChanged = existing.payload?.overdueBy !== payload.overdueBy;
    const dueDateChanged = existing.payload?.dueDate !== payload.dueDate;

    if (wasRead || overdueChanged || dueDateChanged) {
      existing.read_at = null;
      existing.payload = { ...existing.payload, ...payload };
      await existing.save();
      emitNotificationEvent(userId, {
        notificationId: existing._id.toString(),
      });
    } else if (!existing.payload) {
      existing.payload = payload;
      await existing.save();
    }

    return existing;
  }

  const notification = await NotificationModel.create({
    user: userObjectId,
    type: alert.type,
    complaint: alert.complaintId,
    payload,
  });

  emitNotificationEvent(userId, {
    notificationId: notification._id.toString(),
  });

  return notification;
};

const syncOverdueNotificationsForUser = async (userId?: string) => {
  if (!userId) return;
  const userObjectId = resolveObjectId(userId);
  if (!userObjectId) return;

  const ownershipFilters: Record<string, any>[] = [
    { assigned_to: userObjectId },
    {
      'investigation.assignments': {
        $elemMatch: {
          user: userObjectId,
          status: { $ne: 'declined' },
        },
      },
    },
  ];

  const complaints = await ComplaintModel.find({
    archived_on: null,
    status: { $in: ACTIVE_COMPLAINT_STATUSES },
    $or: ownershipFilters,
  })
    .select('complaint_number status assigned_to investigation received_info submission_date created_on')
    .lean();

  const alerts: OverdueAlert[] = [];

  complaints.forEach((complaint: any) => {
    const complaintId = complaint?._id;
    if (!complaintId) return;

    const deadlines = buildDeadlineMetadata(complaint) as DeadlineMetadata;
    const complaintIdString = toIdString(complaintId);

    const assignments = Array.isArray(complaint?.investigation?.assignments)
      ? complaint.investigation.assignments
      : [];

    const investigatorAssigned = assignments.some((assignment: any) => {
      const assignmentUserId = toIdString(assignment?.user);
      if (!assignmentUserId) return false;
      if (assignment?.status === 'declined') return false;
      return assignmentUserId === userId;
    });

    if (investigatorAssigned && deadlines?.investigation?.status === 'overdue') {
      alerts.push({
        key: buildAlertKey('INVESTIGATION_OVERDUE', complaintIdString, 'investigation'),
        type: 'INVESTIGATION_OVERDUE',
        stage: 'investigation',
        complaintId,
        payload: {
          complaint_number: complaint?.complaint_number,
          stage: 'investigation',
          overdueBy: deadlines.investigation?.overdueBy ?? Math.abs(deadlines.investigation?.workingDaysRemaining ?? 0),
          dueDate: deadlines.investigation?.dueDate ?? null,
        },
      });
    }

    const assignedOwnerId = toIdString(complaint?.assigned_to);
    if (assignedOwnerId && assignedOwnerId === userId) {
      if (deadlines?.investigation?.status === 'overdue') {
        alerts.push({
          key: buildAlertKey('COMPLAINT_OVERDUE', complaintIdString, 'investigation'),
          type: 'COMPLAINT_OVERDUE',
          stage: 'investigation',
          complaintId,
          payload: {
            complaint_number: complaint?.complaint_number,
            stage: 'investigation',
            overdueBy: deadlines.investigation?.overdueBy ?? Math.abs(deadlines.investigation?.workingDaysRemaining ?? 0),
            dueDate: deadlines.investigation?.dueDate ?? null,
          },
        });
      }

      if (deadlines?.closure?.status === 'overdue') {
        alerts.push({
          key: buildAlertKey('COMPLAINT_OVERDUE', complaintIdString, 'closure'),
          type: 'COMPLAINT_OVERDUE',
          stage: 'closure',
          complaintId,
          payload: {
            complaint_number: complaint?.complaint_number,
            stage: 'closure',
            overdueBy: deadlines.closure?.overdueBy ?? Math.abs(deadlines.closure?.workingDaysRemaining ?? 0),
            dueDate: deadlines.closure?.dueDate ?? null,
          },
        });
      }
    }
  });

  const desiredKeys = new Set(alerts.map((alert) => alert.key));

  for (const alert of alerts) {
    await upsertSlaNotification(userId, userObjectId, alert);
  }

  const existingSlaNotifications = await NotificationModel.find({
    user: userObjectId,
    type: { $in: SLA_NOTIFICATION_TYPES },
  });

  await Promise.all(
    existingSlaNotifications.map(async (doc: any) => {
      const key = buildAlertKey(doc.type as NotificationType, toIdString(doc.complaint), doc.payload?.stage);
      if (!desiredKeys.has(key) && !doc.read_at) {
        doc.read_at = new Date();
        await doc.save();
      }
    })
  );
};

export const listNotifications = async ({
  userId,
  status,
  limit = 50,
  scope = 'active'
}: {
  userId: string;
  status?: 'all' | 'unread';
  limit?: number;
  scope?: 'all' | 'active';
}) => {
  await syncOverdueNotificationsForUser(userId);

  const condition: Record<string, any> = {
    user: userId
  };

  if (status === 'unread') {
    condition.read_at = { $exists: false };
  }

  const notifications = await NotificationModel.find(condition)
    .sort({ created_at: -1 })
    .limit(limit)
    .populate('complaint', 'status complaint_number')
    .lean();

  const resolvedStatuses = new Set(['RESOLVED', 'CLOSED', 'REJECTED']);

  const serialized = notifications.map((item: any) => {
    const complaintDoc = item?.complaint ?? null;
    const complaintId =
      (complaintDoc?._id && typeof complaintDoc._id.toString === 'function'
        ? complaintDoc._id.toString()
        : undefined) ?? (typeof item.complaint === 'string' ? item.complaint : undefined);

    const complaintStatus = complaintDoc?.status ?? null;
    const complaintNumber = complaintDoc?.complaint_number ?? null;
    const isClosureStage = item?.type === 'COMPLAINT_OVERDUE' && item?.payload?.stage === 'closure';
    const isInvestigationStage = item?.type === 'COMPLAINT_OVERDUE' && item?.payload?.stage !== 'closure';

    let isResolved = complaintStatus ? resolvedStatuses.has(complaintStatus) : false;

    if (item?.type === 'INVESTIGATION_OVERDUE') {
      isResolved = complaintStatus ? ['RESOLVED', 'CLOSED', 'REJECTED'].includes(complaintStatus) : false;
    } else if (isInvestigationStage) {
      isResolved = complaintStatus ? ['RESOLVED', 'CLOSED', 'REJECTED'].includes(complaintStatus) : false;
    } else if (isClosureStage) {
      isResolved = complaintStatus ? ['CLOSED', 'REJECTED'].includes(complaintStatus) : false;
    }

    return {
      ...item,
      complaint: complaintId,
      complaintStatus,
      complaintNumber,
      isResolved,
    };
  });

  if (scope === 'all') {
    return serialized;
  }

  return serialized.filter((notification) => !notification.isResolved);
};

export const markNotificationRead = async ({
  notificationId,
  userId
}: {
  notificationId: string;
  userId: string;
}) => {
  const notification = await NotificationModel.findOne({
    _id: notificationId,
    user: userId
  });

  if (!notification) {
    throw createError('NOT_FOUND');
  }

  notification.read_at = new Date();
  await notification.save();
  return notification;
};

export const markAllNotificationsRead = async ({
  userId
}: {
  userId: string;
}) => {
  await NotificationModel.updateMany(
    {
      user: userId,
      read_at: { $exists: false }
    },
    { read_at: new Date() }
  );
};
