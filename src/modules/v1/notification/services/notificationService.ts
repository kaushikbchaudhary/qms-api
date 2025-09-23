import NotificationModel from '../../../../models/notificationModel';
import { createError } from '../../../../utils/createError';

export const listNotifications = async ({
  userId,
  status,
  limit = 50
}: {
  userId: string;
  status?: 'all' | 'unread';
  limit?: number;
}) => {
  const condition: Record<string, any> = {
    user: userId
  };

  if (status === 'unread') {
    condition.read_at = { $exists: false };
  }

  return NotificationModel.find(condition)
    .sort({ created_at: -1 })
    .limit(limit)
    .lean();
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
