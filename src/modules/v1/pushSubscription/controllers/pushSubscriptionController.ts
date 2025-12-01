import { Request, Response } from 'express';

import config from '../../../../utils/config';
import { errorResponse, successResponse } from '../../../../utils/httpResponse';
import {
  removePushSubscription,
  upsertPushSubscription,
} from '../services/pushSubscriptionService';

const resolveUserId = (req: any) =>
  req.user?._id?.toString?.() ?? req.user?._id ?? req.user?.id;

export const getPublicPushKey = async (_req: Request, res: Response) => {
  successResponse(res, 'Web push key resolved.', {
    publicKey: config.push.publicKey ?? null,
    enabled: Boolean(config.push.publicKey && config.push.privateKey),
  });
};

export const registerPushSubscription = async (req: any, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const subscription = req.body?.subscription ?? req.body?.payload ?? req.body;
    const client = req.body?.client ?? {};

    const record = await upsertPushSubscription({
      userId,
      subscription,
      userAgent: req.headers['user-agent'] as string,
      platform: client.platform,
      appVersion: client.appVersion,
    });

    successResponse(res, 'Push subscription saved.', {
      id: record?._id?.toString?.() ?? record?._id ?? null,
      publicKey: config.push.publicKey ?? null,
    });
  } catch (error: any) {
    const status = error?.status ?? 500;
    const code = error?.code ?? 'INTERNAL_ERROR';
    errorResponse(res, error?.message ?? 'Failed to save push subscription.', status, code);
  }
};

export const deletePushSubscription = async (req: any, res: Response) => {
  try {
    const userId = resolveUserId(req);
    const endpoint = req.body?.endpoint ?? req.query?.endpoint ?? req.params?.endpoint;

    await removePushSubscription({
      userId,
      endpoint,
    });

    successResponse(res, 'Push subscription removed.');
  } catch (error: any) {
    const status = error?.status ?? 500;
    const code = error?.code ?? 'INTERNAL_ERROR';
    errorResponse(res, error?.message ?? 'Failed to remove push subscription.', status, code);
  }
};
