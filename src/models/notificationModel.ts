import mongoose, { Schema } from 'mongoose';
import paginate from './plugins/paginate';

export type NotificationType =
  | 'COMPLAINT_ASSIGNED'
  | 'INVESTIGATION_ASSIGNED'
  | 'INVESTIGATION_UPDATED'
  | 'COMPLAINT_OVERDUE'
  | 'INVESTIGATION_OVERDUE'
  | 'DEVICE_REQUEST_SUBMITTED'
  | 'DEVICE_REQUEST_READY_FOR_PICKUP'
  | 'DEVICE_REQUEST_ISSUED'
  | 'DEVICE_REQUEST_STATUS_CHANGED';

const NotificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'user', required: true },
    type: {
    type: String,
      enum: [
        'COMPLAINT_ASSIGNED',
        'INVESTIGATION_ASSIGNED',
        'INVESTIGATION_UPDATED',
        'COMPLAINT_OVERDUE',
        'INVESTIGATION_OVERDUE',
        'DEVICE_REQUEST_SUBMITTED',
        'DEVICE_REQUEST_READY_FOR_PICKUP',
        'DEVICE_REQUEST_ISSUED',
        'DEVICE_REQUEST_STATUS_CHANGED',
      ],
      required: true
    },
    complaint: { type: Schema.Types.ObjectId, ref: 'complaint' },
    payload: { type: Schema.Types.Mixed },
    read_at: { type: Date },
    metadata: {
      created_by: { type: Schema.Types.ObjectId, ref: 'user' }
    }
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at'
    }
  }
);

NotificationSchema.plugin(paginate);

export const NotificationModel = mongoose.model('notification', NotificationSchema);

export default NotificationModel;
