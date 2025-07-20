import mongoose, { Schema, Document } from 'mongoose';

export type MasterType = 'CUSTOMER_COMMUNICATION' | 'COMPLAINT_TYPE' | 'RESOLUTION_METHOD' | 'ROOT_CAUSE' | 'FINAL_DISPOSITION';

export const MasterTypes = ['CUSTOMER_COMMUNICATION', 'COMPLAINT_TYPE', 'RESOLUTION_METHOD', 'ROOT_CAUSE', 'FINAL_DISPOSITION'];

export interface IMaster extends Document {
  master_name: string;
  master_type: MasterType;
  master_config?: Record<string, any>;
  master_created_on?: Date;
  master_created_by?: Record<string, any>;
  master_updated_on?: Date;
  master_updated_by?: Record<string, any>;
  master_archived_on?: Date;
  master_archived_by?: Record<string, any>;
}

const MasterSchema: Schema = new Schema({
  master_name: {
    type: String,
    trim: true,
    required: true
  },
  master_type: {
    type: String,
    trim: true,
    enum: MasterTypes,
    required: true
  },
  master_config: {
    type: Schema.Types.Mixed
  },
  master_created_on: {
    type: Date,
    default: Date.now
  },
  master_created_by: {
    type: Schema.Types.Mixed
  },
  master_updated_on: {
    type: Date,
    default: Date.now
  },
  master_updated_by: {
    type: Schema.Types.Mixed
  },
  master_archived_on: {
    type: Date
  },
  master_archived_by: {
    type: Schema.Types.Mixed
  }
}, { timestamps: false });

export const MasterModel = mongoose.model<IMaster>('Master', MasterSchema);
