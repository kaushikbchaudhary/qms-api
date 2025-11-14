import mongoose, { Schema } from 'mongoose';

export interface CapaDocument extends mongoose.Document {
  capa_id: string;
  capa_initiation_date: Date;
  capa_action_completion_date?: Date;
  source_of_non_conformance?: string;
  complaint_reference?: string;
  description?: string;
  capa_category?: string;
  impacts_safety_or_compliance?: boolean;
  is_repeated?: boolean;
  proceed_to_capa?: boolean;
  root_cause_analysis?: string;
  correction?: string;
  corrective_action?: string;
  preventive_action?: string;
  extension_justification?: string;
  effectiveness_plan?: string;
  effectiveness_review_due_date?: Date;
  is_capa_closed?: boolean;
  capa_closure_date?: Date;
  prepared_by?: {
    name?: string;
    designation?: string;
  };
  pdf?: {
    filename: string;
    path: string;
    generated_at: Date;
  };
  linked_complaint?: mongoose.Types.ObjectId | null;
  linked_nc?: string | null;
  created_by?: mongoose.Types.ObjectId;
  created_by_snapshot?: {
    name?: string;
    designation?: string;
  };
  created_at?: Date;
  updated_at?: Date;
}

const PreparedBySchema = new Schema(
  {
    name: { type: String, trim: true },
    designation: { type: String, trim: true },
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

const CapaSchema = new Schema(
  {
    capa_id: { type: String, required: true, unique: true, index: true },
    capa_initiation_date: { type: Date, required: true },
    capa_action_completion_date: { type: Date },
    source_of_non_conformance: { type: String, trim: true },
    complaint_reference: { type: String, trim: true },
    description: { type: String, trim: true },
    capa_category: { type: String, trim: true },
    impacts_safety_or_compliance: { type: Boolean, default: false },
    is_repeated: { type: Boolean, default: false },
    proceed_to_capa: { type: Boolean, default: false },
    root_cause_analysis: { type: String, trim: true },
    correction: { type: String, trim: true },
    corrective_action: { type: String, trim: true },
    preventive_action: { type: String, trim: true },
    extension_justification: { type: String, trim: true },
    effectiveness_plan: { type: String, trim: true },
    effectiveness_review_due_date: { type: Date },
    is_capa_closed: { type: Boolean, default: false },
    capa_closure_date: { type: Date },
    prepared_by: PreparedBySchema,
    pdf: PdfSchema,
    linked_complaint: { type: Schema.Types.ObjectId, ref: 'complaint', default: null, index: true },
    linked_nc: { type: String, trim: true, default: null },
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

export const CapaModel = mongoose.model<CapaDocument>('capa', CapaSchema);

export default CapaModel;
