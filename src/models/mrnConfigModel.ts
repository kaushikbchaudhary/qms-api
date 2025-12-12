import mongoose, { Schema } from 'mongoose';
import { DEFAULT_SEQUENCE_SIZE } from '../constants/mrn';

const MrnConfigSchema = new Schema(
  {
    mrnType: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      index: true,
    },
    pattern: {
      type: String,
      required: true,
      trim: true,
    },
    current_sequence_no: {
      type: Number,
      default: 0,
      min: 0,
    },
    sequence_no_size: {
      type: Number,
      default: DEFAULT_SEQUENCE_SIZE,
      min: 1,
      max: 12,
    },
    created_by: {
      type: Schema.Types.Mixed,
    },
    updated_by: {
      type: Schema.Types.Mixed,
    },
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  },
);

export interface MrnConfigDocument extends mongoose.Document {
  mrnType: string;
  pattern: string;
  current_sequence_no: number;
  sequence_no_size: number;
  created_at?: Date;
  updated_at?: Date;
  created_by?: any;
  updated_by?: any;
}

export const MrnConfigModel = mongoose.model<MrnConfigDocument>('mrnConfig', MrnConfigSchema);

export default MrnConfigModel;
