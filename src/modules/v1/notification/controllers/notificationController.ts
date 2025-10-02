import { Request, Response } from 'express';
import { successResponse } from '../../../../utils/httpResponse';
import { listNotifications, markNotificationRead, markAllNotificationsRead } from '../services/notificationService';

export const getNotifications = async (req: any, res: Response) => {
  const { status, limit, scope } = req.query as {
    status?: 'all' | 'unread';
    limit?: string;
    scope?: 'all' | 'active';
  };
  const notifications = await listNotifications({
    userId: req.user?._id?.toString?.() ?? req.user?._id ?? req.user?.id,
    status: status === 'unread' ? 'unread' : 'all',
    limit: limit ? Number(limit) : undefined,
    scope: scope === 'all' ? 'all' : 'active'
  });

  successResponse(res, 'Notifications fetched successfully.', notifications);
};

export const markNotificationAsRead = async (req: any, res: Response) => {
  const { id } = req.params;
  const notification = await markNotificationRead({
    notificationId: id,
    userId: req.user?._id?.toString?.() ?? req.user?._id ?? req.user?.id
  });

  successResponse(res, 'Notification marked as read.', notification);
};

export const markAllAsRead = async (req: any, res: Response) => {
  await markAllNotificationsRead({
    userId: req.user?._id?.toString?.() ?? req.user?._id ?? req.user?.id
  });

  successResponse(res, 'All notifications marked as read.');
};
