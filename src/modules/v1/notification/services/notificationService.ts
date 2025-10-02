import NotificationModel from '../../../../models/notificationModel';
import { createError } from '../../../../utils/createError';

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
    const isResolved = complaintStatus ? resolvedStatuses.has(complaintStatus) : false;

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
