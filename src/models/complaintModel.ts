import mongoose, { Schema, Document } from 'mongoose';

export interface IComplaint extends Document {
  date_of_submission: Date;
  complaint_number: string;

  customer: {
    name: string;
    company?: string;
    contact_number: string;
    email: string;
  };

  product: {
    name_or_model: string;
    unique_identifier?: string;
    serial_number?: string;
    date_of_purchase?: Date;
  };

  complaint_type: string; // e.g., 'Performance issue', 'Faulty equipment', etc.
  
  issue_details: {
    description: string;
    problem_start_date: Date;
    occurred_before: boolean;
    replication_steps?: string;
  };

  customer_impact: string;

  previous_contact?: {
    reported_before: boolean;
    reference_number?: string;
    contact_date?: Date;
    person_contacted?: string;
  };

  customer_actions?: {
    troubleshooting_done: boolean;
    troubleshooting_description?: string;
  };

  preferred_resolution: string; // e.g., 'Replacement', 'Refund', etc.
  replacement_details?: {
    batch_number?: string;
    serial_number?: string;
    mfg_date?: Date;
  };

  attachments?: string[]; // File paths or URLs to images/documents

  created_on?: Date;
  created_by?: Record<string, any>;
  updated_on?: Date;
  updated_by?: Record<string, any>;
  archived_on?: Date;
  archived_by?: Record<string, any>;
}

const ComplaintSchema: Schema = new Schema({
  date_of_submission: { type: Date, required: true },
  complaint_number: { type: String, required: true },

  customer: {
    name: { type: String, required: true },
    company: { type: String },
    contact_number: { type: String, required: true },
    email: { type: String, required: true }
  },

  product: {
    name_or_model: { type: String, required: true },
    unique_identifier: { type: String },
    serial_number: { type: String },
    date_of_purchase: { type: Date }
  },

  complaint_type: { type: String, required: true },

  issue_details: {
    description: { type: String, required: true },
    problem_start_date: { type: Date, required: true },
    occurred_before: { type: Boolean, required: true },
    replication_steps: { type: String }
  },

  customer_impact: { type: String, required: true },

  previous_contact: {
    reported_before: { type: Boolean },
    reference_number: { type: String },
    contact_date: { type: Date },
    person_contacted: { type: String }
  },

  customer_actions: {
    troubleshooting_done: { type: Boolean },
    troubleshooting_description: { type: String }
  },

  preferred_resolution: { type: String, required: true },
  replacement_details: {
    batch_number: { type: String },
    serial_number: { type: String },
    mfg_date: { type: Date }
  },

  attachments: [{ type: String }],

  created_on: { type: Date, default: Date.now },
  created_by: { type: Schema.Types.Mixed },
  updated_on: { type: Date, default: Date.now },
  updated_by: { type: Schema.Types.Mixed },
  archived_on: { type: Date },
  archived_by: { type: Schema.Types.Mixed }
}, { timestamps: false });

export const ComplaintModel = mongoose.model<IComplaint>('Complaint', ComplaintSchema);
