import webPush, { PushSubscription } from 'web-push';
import { Types } from 'mongoose';

import config from '../../../../utils/config';
import { createError } from '../../../../utils/createError';
import NotificationModel from '../../../../models/notificationModel';
import PushSubscriptionModel from '../../../../models/pushSubscriptionModel';

type NormalizedSubscription = {
  endpoint: string;
  expirationTime?: number | null;
  keys: {
    p256dh: string;
    auth: string;
  };
};

type UpsertOptions = {
  userId: string;
  subscription: NormalizedSubscription | PushSubscription | null;
  userAgent?: string;
  platform?: string;
  appVersion?: string;
};

type RemoveOptions = {
  userId: string;
  endpoint?: string | null;
};

type PushNotificationPayload = {
  title: string;
  body: string;
  url: string;
  tag?: string;
  icon?: string;
};

const isWebPushConfigured = Boolean(config.push.publicKey && config.push.privateKey);

if (isWebPushConfigured) {
  webPush.setVapidDetails(
    `mailto:${config.push.contactEmail ?? 'no-reply@example.com'}`,
    config.push.publicKey as string,
    config.push.privateKey as string
  );
}

const toNormalizedSubscription = (
  subscription?: NormalizedSubscription | PushSubscription | null
): NormalizedSubscription | null => {
  if (!subscription) return null;
  const json: any =
    typeof (subscription as any).toJSON === 'function'
      ? (subscription as any).toJSON()
      : subscription;

  if (!json?.endpoint || !json?.keys?.p256dh || !json?.keys?.auth) {
    return null;
  }

  return {
    endpoint: json.endpoint,
    keys: {
      p256dh: json.keys.p256dh,
      auth: json.keys.auth,
    },
    expirationTime: json.expirationTime ?? null,
  };
};

const getBaseUrl = () => config.app.publicBaseUrl || '';

const formatDeviceStatus = (status?: string | null) => {
  if (!status) return 'Status updated';
  return status
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
};

const resolveDeviceRequestIdentifier = (payload: Record<string, any> = {}) => {
  if (typeof payload.request_number === 'string' && payload.request_number.trim()) {
    return payload.request_number.trim();
  }
  return 'Device request';
};

const resolveNotificationTitle = (notification: any) => {
  if (notification?.type?.toString?.()?.startsWith('DEVICE_REQUEST')) {
    return resolveDeviceRequestIdentifier(notification?.payload ?? {});
  }
  if (notification?.complaint?.complaint_number) {
    return notification.complaint.complaint_number;
  }
  if (notification?.payload?.complaint_number) {
    return notification.payload.complaint_number;
  }
  return 'Complaint update';
};

const buildNotificationSummary = (notification: any) => {
  const payload = notification?.payload ?? {};
  switch (notification?.type) {
    case 'COMPLAINT_ASSIGNED':
      return 'Complaint assigned to you';
    case 'INVESTIGATION_ASSIGNED':
      return 'Investigation task assigned';
    case 'INVESTIGATION_UPDATED':
      return 'Investigation updated';
    case 'COMPLAINT_OVERDUE': {
      const stageLabel = payload.stage === 'closure' ? 'Closure' : 'Investigation';
      const overdueBy = payload.overdueBy;
      const suffix = overdueBy ? `by ${overdueBy} working day(s).` : 'and needs attention.';
      return `${stageLabel} timeline overdue ${suffix}`;
    }
    case 'INVESTIGATION_OVERDUE': {
      const overdueBy = payload.overdueBy;
      const suffix = overdueBy ? `by ${overdueBy} working day(s).` : 'and needs attention.';
      return `Investigation timeline overdue ${suffix}`;
    }
    case 'DEVICE_REQUEST_SUBMITTED':
      return `${resolveDeviceRequestIdentifier(payload)} was submitted`;
    case 'DEVICE_REQUEST_READY_FOR_PICKUP':
      return `${resolveDeviceRequestIdentifier(payload)} is ready for pickup`;
    case 'DEVICE_REQUEST_ISSUED':
      return `${resolveDeviceRequestIdentifier(payload)} has been issued`;
    case 'DEVICE_REQUEST_STATUS_CHANGED': {
      const statusLabel = formatDeviceStatus(payload.status);
      return `${resolveDeviceRequestIdentifier(payload)} status updated to ${statusLabel}`;
    }
    default:
      return 'New notification';
  }
};

const resolveNotificationUrl = (notification: any) => {
  const payload = notification?.payload ?? {};
  const baseUrl = getBaseUrl();

  if (notification?.complaint) {
    const complaintId =
      typeof notification.complaint === 'string'
        ? notification.complaint
        : notification.complaint?._id?.toString?.();
    if (complaintId) {
      const path = `/dashboard/complaints/${complaintId}`;
      return baseUrl ? `${baseUrl}${path}` : path;
    }
  }

  if (payload?.requestId) {
    const path = `/dashboard/device-material-issues/${payload.requestId}`;
    return baseUrl ? `${baseUrl}${path}` : path;
  }

  return baseUrl || '/dashboard';
};

const buildPushPayload = (notification: any): PushNotificationPayload => {
  return {
    title: resolveNotificationTitle(notification),
    body: buildNotificationSummary(notification),
    url: resolveNotificationUrl(notification),
    tag: `notification:${notification?._id?.toString?.() ?? ''}`,
    icon: `${getBaseUrl() || ''}/file.svg`,
  };
};

export const upsertPushSubscription = async ({
  userId,
  subscription,
  userAgent,
  platform,
  appVersion,
}: UpsertOptions) => {
  if (!userId) {
    throw createError('USER_ID_REQUIRED');
  }

  const normalized = toNormalizedSubscription(subscription);
  if (!normalized) {
    throw createError('VALIDATION_ERROR', 'Invalid push subscription payload.');
  }

  const payload: any = {
    user: new Types.ObjectId(userId),
    endpoint: normalized.endpoint,
    keys: normalized.keys,
    expirationTime: normalized.expirationTime ? new Date(normalized.expirationTime) : null,
    revoked_at: null,
    last_used_at: new Date(),
  };

  if (userAgent) payload.userAgent = userAgent;
  if (platform) payload.platform = platform;
  if (appVersion) payload.appVersion = appVersion;

  const existing = await PushSubscriptionModel.findOne({
    user: userId,
    endpoint: normalized.endpoint,
  });

  if (existing) {
    existing.set(payload);
    await existing.save();
    return existing;
  }

  return PushSubscriptionModel.create(payload);
};

export const removePushSubscription = async ({ userId, endpoint }: RemoveOptions) => {
  if (!userId) {
    throw createError('USER_ID_REQUIRED');
  }
  if (!endpoint) {
    throw createError('VALIDATION_ERROR', 'Subscription endpoint is required.');
  }

  await PushSubscriptionModel.updateMany(
    { user: userId, endpoint },
    { revoked_at: new Date() }
  );
};

export const sendWebPushNotification = async ({
  userId,
  notificationId,
}: {
  userId: string;
  notificationId?: string | null;
}) => {
  if (!isWebPushConfigured) return;
  if (!userId || !notificationId) return;

  const notification = await NotificationModel.findOne({
    _id: notificationId,
    user: userId,
  })
    .populate('complaint', 'complaint_number status')
    .lean();

  if (!notification) return;

  const payload = buildPushPayload(notification);

  const subscriptions = await PushSubscriptionModel.find({
    user: userId,
    $or: [{ revoked_at: { $exists: false } }, { revoked_at: null }],
  }).lean();

  await Promise.all(
    subscriptions.map(async (subscription) => {
      if (!subscription.keys) {
        await PushSubscriptionModel.updateOne(
          { _id: subscription._id },
          { revoked_at: new Date() }
        );
        return;
      }

      try {
        await webPush.sendNotification(
          {
            endpoint: subscription.endpoint,
            keys: subscription.keys,
          },
          JSON.stringify({
            ...payload,
            data: {
              url: payload.url,
              notificationId,
              type: notification.type,
              complaint: notification.complaint?._id ?? notification.complaint,
            },
          }),
          {
            TTL: 60 * 60,
          }
        );

        await PushSubscriptionModel.updateOne(
          { _id: subscription._id },
          { last_used_at: new Date(), revoked_at: null }
        );
      } catch (error: any) {
        const statusCode = error?.statusCode || error?.code;
        if (statusCode === 404 || statusCode === 410) {
          await PushSubscriptionModel.updateOne(
            { _id: subscription._id },
            { revoked_at: new Date() }
          );
        } else {
          console.error('Web push send failed', {
            statusCode,
            message: error?.message,
            endpoint: subscription.endpoint,
          });
        }
      }
    })
  );
};
