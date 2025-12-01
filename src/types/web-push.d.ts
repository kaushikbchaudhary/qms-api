declare module 'web-push' {
  export type PushSubscriptionKeys = {
    p256dh: string;
    auth: string;
  };

  export interface PushSubscription {
    endpoint: string;
    expirationTime?: number | null;
    keys: PushSubscriptionKeys;
    toJSON?: () => PushSubscription;
  }

  export interface SendResult {
    statusCode?: number;
    body?: string;
    headers?: Record<string, string>;
  }

  export interface SendOptions {
    TTL?: number;
    vapidDetails?: {
      subject: string;
      publicKey: string;
      privateKey: string;
    };
  }

  export function setVapidDetails(
    subject: string,
    publicKey: string,
    privateKey: string
  ): void;

  export function sendNotification(
    subscription: PushSubscription,
    payload?: string | Buffer,
    options?: SendOptions
  ): Promise<SendResult>;

  const webPush: {
    setVapidDetails: typeof setVapidDetails;
    sendNotification: typeof sendNotification;
  };

  export default webPush;
}
