import mongoose, { Schema } from 'mongoose';

const PushSubscriptionSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'user', required: true },
    endpoint: { type: String, required: true },
    keys: {
      p256dh: { type: String, required: true },
      auth: { type: String, required: true },
    },
    expirationTime: { type: Date },
    userAgent: { type: String },
    platform: { type: String },
    appVersion: { type: String },
    last_used_at: { type: Date },
    revoked_at: { type: Date },
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  }
);

PushSubscriptionSchema.index({ user: 1, endpoint: 1 }, { unique: true });

export const PushSubscriptionModel = mongoose.model('push_subscription', PushSubscriptionSchema);

export default PushSubscriptionModel;
