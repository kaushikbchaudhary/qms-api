import mongoose, { Schema } from 'mongoose';
import paginate from './plugins/paginate';
import {
  DeviceMaterialIssueStatus,
  DeviceMaterialIssueStatusType,
} from '../constants/deviceMaterialIssue';
import { generateDeviceMaterialIssueNumber } from '../utils/common';

const AttachmentSchema = new Schema(
  {
    filename: { type: String, required: true },
    path: { type: String, required: true },
    uploaded_by: { type: Schema.Types.ObjectId, ref: 'user' },
    uploaded_at: { type: Date, default: Date.now },
    description: { type: String, trim: true },
  },
  { _id: false },
);

const StatusHistorySchema = new Schema(
  {
    status: {
      type: String,
      enum: Object.values(DeviceMaterialIssueStatus),
      required: true,
    },
    changed_at: { type: Date, default: Date.now },
    changed_by: { type: Schema.Types.ObjectId, ref: 'user', required: true },
    notes: { type: String, trim: true },
    override: { type: Boolean, default: false },
  },
  { _id: false },
);

const SignatureSchema = new Schema(
  {
    signed_by: { type: Schema.Types.ObjectId, ref: 'user' },
    name: { type: String, trim: true },
    acknowledgement: { type: String, trim: true },
    signature_path: { type: String, trim: true },
    signed_at: { type: Date },
    metadata: {
      device_id: { type: String, trim: true },
      ip_address: { type: String, trim: true },
      user_agent: { type: String, trim: true },
    },
  },
  { _id: false },
);

const DeviceMaterialIssueSchema = new Schema(
  {
    request_number: {
      type: String,
      unique: true,
      default: generateDeviceMaterialIssueNumber,
      index: true,
    },
    status: {
      type: String,
      enum: Object.values(DeviceMaterialIssueStatus),
      default: DeviceMaterialIssueStatus.DRAFT,
      index: true,
    },
    priority: {
      type: String,
      enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
      default: 'MEDIUM',
    },
    requested_by: { type: Schema.Types.ObjectId, ref: 'user', required: true },
    requester_snapshot: {
      name: { type: String, required: true },
      department: { type: String, trim: true },
      contact_number: { type: String, trim: true },
      email: { type: String, trim: true },
      employee_id: { type: String, trim: true },
    },
    device_details: {
      category: { type: String, trim: true, required: true },
      model: { type: String, trim: true },
      specification: { type: String, trim: true },
      serial_number: { type: String, trim: true },
      quantity: { type: Number, min: 1, required: true },
      unit: { type: String, trim: true },
      expected_use_duration: { type: String, trim: true },
    },
    purpose: {
      description: { type: String, trim: true, required: true },
      project_code: { type: String, trim: true },
      client_reference: { type: String, trim: true },
      justification: { type: String, trim: true },
    },
    production: {
      assigned_to: { type: Schema.Types.ObjectId, ref: 'user' },
      assigned_at: { type: Date },
      notes: { type: String, trim: true },
      batch_number: { type: String, trim: true },
      lot_numbers: [{ type: String, trim: true }],
      prepared_on: { type: Date },
    },
    approval: {
      approved_by: { type: Schema.Types.ObjectId, ref: 'user' },
      approved_at: { type: Date },
      notes: { type: String, trim: true },
    },
    quality_checks: {
      checklist: [{ type: String, trim: true }],
      completed_by: { type: Schema.Types.ObjectId, ref: 'user' },
      completed_at: { type: Date },
      remarks: { type: String, trim: true },
    },
  pickup: {
      scheduled_for: { type: Date },
      location: { type: String, trim: true },
      issued_by: { type: Schema.Types.ObjectId, ref: 'user' },
      issued_at: { type: Date },
      store_signed_by: { type: Schema.Types.ObjectId, ref: 'user' },
      store_signature_path: { type: String, trim: true },
      store_signed_at: { type: Date },
      store_signed_name: { type: String, trim: true },
      override_reason: { type: String, trim: true },
      fifo_position: { type: Number, index: true },
    },
    recipient: SignatureSchema,
    attachments: [AttachmentSchema],
    status_history: [StatusHistorySchema],
    progress_metadata: {
      requested_on: { type: Date, default: Date.now },
      submitted_at: { type: Date },
      reviewed_at: { type: Date },
      approved_at: { type: Date },
      production_started_at: { type: Date },
      ready_for_pickup_at: { type: Date },
      issued_at: { type: Date },
      closed_at: { type: Date },
      rejected_at: { type: Date },
    },
    custom_fields: {
      type: Schema.Types.Mixed,
    },
    archived_on: { type: Date, default: null },
    created_by: { type: Schema.Types.ObjectId, ref: 'user', required: true },
    updated_by: { type: Schema.Types.ObjectId, ref: 'user' },
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  },
);

DeviceMaterialIssueSchema.plugin(paginate);

export interface DeviceMaterialIssueDocument extends mongoose.Document {
  request_number: string;
  status: DeviceMaterialIssueStatusType;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  requested_by: mongoose.Types.ObjectId;
  requester_snapshot?: {
    name?: string;
    department?: string;
    contact_number?: string;
    email?: string;
    employee_id?: string;
  };
  device_details: {
    category: string;
    model?: string;
    specification?: string;
    serial_number?: string;
    quantity: number;
    unit?: string;
    expected_use_duration?: string;
  };
  purpose: {
    description: string;
    project_code?: string;
    client_reference?: string;
    justification?: string;
  };
  production?: {
    assigned_to?: mongoose.Types.ObjectId;
    assigned_at?: Date;
    notes?: string;
    batch_number?: string;
    lot_numbers?: string[];
    prepared_on?: Date;
  };
  approval?: {
    approved_by?: mongoose.Types.ObjectId;
    approved_at?: Date;
    notes?: string;
  };
  quality_checks?: {
    checklist?: string[];
    completed_by?: mongoose.Types.ObjectId;
    completed_at?: Date;
    remarks?: string;
  };
  pickup?: {
    scheduled_for?: Date;
    location?: string;
    issued_by?: mongoose.Types.ObjectId;
    issued_at?: Date;
    store_signed_by?: mongoose.Types.ObjectId;
    store_signature_path?: string;
    store_signed_at?: Date;
    store_signed_name?: string;
    override_reason?: string;
    fifo_position?: number;
  };
  recipient?: {
    signed_by?: mongoose.Types.ObjectId;
    name?: string;
    acknowledgement?: string;
    signature_path?: string;
    signed_at?: Date;
    metadata?: {
      device_id?: string;
      ip_address?: string;
      user_agent?: string;
    };
  };
  attachments?: any[];
  status_history?: Array<{
    status: DeviceMaterialIssueStatusType;
    changed_at?: Date;
    changed_by?: mongoose.Types.ObjectId;
    notes?: string;
    override?: boolean;
  }>;
  progress_metadata?: {
    requested_on?: Date;
    submitted_at?: Date;
    reviewed_at?: Date;
    approved_at?: Date;
    production_started_at?: Date;
    ready_for_pickup_at?: Date;
    issued_at?: Date;
    closed_at?: Date;
    rejected_at?: Date;
  };
  created_at?: Date;
  updated_at?: Date;
}

export const DeviceMaterialIssueModel = mongoose.model(
  'device_material_issue',
  DeviceMaterialIssueSchema,
);

export default DeviceMaterialIssueModel;
