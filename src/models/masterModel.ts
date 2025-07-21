import mongoose, { Schema, Document } from 'mongoose';

export type MasterType = 'CUSTOMER_COMMUNICATION' | 'COMPLAINT_TYPE' | 'RESOLUTION_METHOD' | 'ROOT_CAUSE' | 'FINAL_DISPOSITION';

export const MasterTypes = ['CUSTOMER_COMMUNICATION', 'COMPLAINT_TYPE', 'RESOLUTION_METHOD', 'ROOT_CAUSE', 'FINAL_DISPOSITION'];

export interface IMaster extends Document {
  name: string;
  type: MasterType;
  config?: Record<string, any>;
  created_on?: Date;
  created_by?: Record<string, any>;
  updated_on?: Date;
  updated_by?: Record<string, any>;
  archived_on?: Date;
  archived_by?: Record<string, any>;
}

const MasterSchema: Schema = new Schema({
  name: {
    type: String,
    trim: true,
    required: true
  },
  type: {
    type: String,
    trim: true,
    enum: MasterTypes,
    required: true
  },
  config: {
    type: Schema.Types.Mixed
  },
  created_on: {
    type: Date,
    default: Date.now
  },
  created_by: {
    type: Schema.Types.Mixed
  },
  updated_on: {
    type: Date,
    default: Date.now
  },
  updated_by: {
    type: Schema.Types.Mixed
  },
  archived_on: {
    type: Date
  },
  archived_by: {
    type: Schema.Types.Mixed
  }
}, { timestamps: false });

export const MasterModel = mongoose.model<IMaster>('master', MasterSchema);
