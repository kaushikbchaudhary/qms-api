import mongoose, { Schema } from 'mongoose';

export type NcSource =
  | 'incoming-material'
  | 'in-process-inspection'
  | 'final-inspection'
  | 'customer-complaint'
  | 'post-market-surveillance'
  | 'other';

export interface NcDocument extends mongoose.Document {
  nc_number: string;
  report_date: Date;
  reported_by?: string;
  department?: string;
  non_conformance_type?: string;
  description?: string;
  sources?: NcSource[];
  source_other?: string;
  product_details?: {
    name?: string;
    code_or_batch?: string;
    serial_number?: string;
    supplier?: string;
  };
  capa_required?: boolean;
  capa_number?: string;
  capa_issued_to?: string;
  reason_no_capa?: string;
  comments?: string;
  approval?: {
    remarks?: string;
    name?: string;
    designation?: string;
    date?: Date;
  };
  pdf?: {
    filename: string;
    path: string;
    generated_at: Date;
  };
  created_by?: mongoose.Types.ObjectId;
  created_by_snapshot?: {
    name?: string;
    designation?: string;
  };
  created_at?: Date;
  updated_at?: Date;
}

const ProductDetailsSchema = new Schema(
  {
    name: { type: String, trim: true },
    code_or_batch: { type: String, trim: true },
    serial_number: { type: String, trim: true },
    supplier: { type: String, trim: true },
  },
  { _id: false },
);

const ApprovalSchema = new Schema(
  {
    remarks: { type: String, trim: true },
    name: { type: String, trim: true },
    designation: { type: String, trim: true },
    date: { type: Date },
  },
  { _id: false },
);

const PdfSchema = new Schema(
  {
    filename: { type: String, required: true, trim: true },
    path: { type: String, required: true, trim: true },
    generated_at: { type: Date, required: true, default: Date.now },
  },
  { _id: false },
);

const SnapshotSchema = new Schema(
  {
    name: { type: String, trim: true },
    designation: { type: String, trim: true },
  },
  { _id: false },
);

const NcSchema = new Schema(
  {
    nc_number: { type: String, required: true, unique: true, index: true },
    report_date: { type: Date, required: true },
    reported_by: { type: String, trim: true },
    department: { type: String, trim: true },
    non_conformance_type: { type: String, trim: true },
    description: { type: String, trim: true },
    sources: [{ type: String, trim: true }],
    source_other: { type: String, trim: true },
    product_details: ProductDetailsSchema,
    capa_required: { type: Boolean, default: false },
    capa_number: { type: String, trim: true },
    capa_issued_to: { type: String, trim: true },
    reason_no_capa: { type: String, trim: true },
    comments: { type: String, trim: true },
    approval: ApprovalSchema,
    pdf: PdfSchema,
    created_by: { type: Schema.Types.ObjectId, ref: 'user' },
    created_by_snapshot: SnapshotSchema,
  },
  {
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  },
);

export const NcModel = mongoose.model<NcDocument>('nc', NcSchema);

export default NcModel;
