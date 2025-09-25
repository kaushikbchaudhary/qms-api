import mongoose, { Schema, Model, Document } from 'mongoose';
import paginate from './plugins/paginate';
import { generateComplaintNumber } from '../utils/common';
import {ComplaintStatus} from "../constants/common";

const ComplaintSchema: Schema = new Schema({
  submission_date: {
    type: Date,
    default: Date.now
  },
  complaint_number: {
    type: String,
    trim: true,
    required: true,
    unique: true,
    default: generateComplaintNumber,
  },
  customer: {
    name: {
      type: String,
      trim: true,
      required: true
    },
    company: {
      type: String,
      trim: true
    },
    contact_number: {
      type: String,
      trim: true,
      required: true
    },
    email: {
      type: String,
      trim: true,
      required: true
    }
  },
  product_details: {
    model: {
      type: String,
      trim: true,
      required: true
    },
    batch_number: {
      type: String,
      trim: true
    },
    serial_number: {
      type: String,
      trim: true,
      required: true
    },
    purchase_date: {
      type: Date
    },
    config: {
      type: Schema.Types.Mixed,
    }
  },
  complaint_type: {
    name: {
      type: String,
      trim: true,
      required: true
    },
    description: {
      type: String,
      trim: true
    },
    config: {
      type: Schema.Types.Mixed,
    }
  },
  issue_details: {
    description: {
      type: String,
      trim: true,
      required: true
    },
    problem_start_date: {
      type: Date,
      trim: true,
      required: true
    },
    occurred_before: {
      type: String,
      trim: true,
      required: true
    },
    replication_steps: {
      type: String,
      trim: true
    }
  },
  customer_impact: {
    type: String,
    trim: true,
    required: true
  },
  previous_contact: {
    reported_before: {
      type: String,
      required: true
    },
    reference_number: {
      type: String,
      trim: true
    },
    contact_date: {
      type: Date
    },
    person_contacted: {
      type: String,
      trim: true
    }
  },
  customer_actions: {
    troubleshooting_done: {
      type: String
    },
    troubleshooting_description: {
      type: String,
      trim: true
    }
  },
  preferred_resolution_method: {
    name: {
      type: String,
      trim: true,
      required: true
    },
    description: {
      type: String,
      trim: true,
    },
    config: {
      type: Schema.Types.Mixed,
    }
  },
  replacement_details: {
    batch_number: {
      type: String,
      trim: true
    },
    serial_number: {
      type: String,
      trim: true
    },
    mfg_date: {
      type: Date
    }
  },
  attachments: [
    {
      type: String,
      trim: true
    }
  ],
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
  },
  // New workflow fields
  status: {
    type: String,
    enum: [ComplaintStatus.SUBMITTED, ComplaintStatus.UNDER_INVESTIGATION, ComplaintStatus.RESOLVED, ComplaintStatus.REJECTED, ComplaintStatus.CLOSED],
    default: 'SUBMITTED'
  },
  status_history: [{
    status: String,
    changed_by: { type: Schema.Types.ObjectId, ref: 'user' },
    changed_at: { type: Date, default: Date.now },
    comments: String
  }],
  assigned_to: {
    type: Schema.Types.ObjectId,
    ref: 'user',
    default: null
  },
  assigned_at: {
    type: Date
  },
  assignee_read_at: {
    type: Date
  },
  assignment_history: [{
    assigned_to: { type: Schema.Types.ObjectId, ref: 'user' },
    assigned_by: { type: Schema.Types.ObjectId, ref: 'user' },
    assigned_at: { type: Date, default: Date.now },
    note: { type: String, trim: true }
  }],

  // Received Info
  received_info: {
    receiver_name: { type: String, trim: true },
    receiver_role: { type: String, trim: true },
    received_date: { type: Date , default: Date.now }
  },

  // Investigation
  investigation: {
    investigation_date: { type: Date },
    investigating_officers: [{
      sr_no: Number,
      user: { type: Schema.Types.ObjectId, ref: 'user' },
      name: String,
      designation: String,
      signature: String // Consider storing signature as a reference to a file
    }],
    assignments: [{
      user: { type: Schema.Types.ObjectId, ref: 'user', required: true },
      assigned_by: { type: Schema.Types.ObjectId, ref: 'user' },
      assigned_at: { type: Date, default: Date.now },
      read_at: { type: Date },
      accepted_at: { type: Date },
      status: {
        type: String,
        enum: ['pending', 'accepted', 'declined'],
        default: 'pending'
      },
      note: { type: String, trim: true }
    }],
    root_cause: {
      identified: {
        type: String,
        enum: ['Device Failure', 'Manufacturing Issue', 'Labelling/IFU',
          'Customer Misuse', 'No Fault Found', 'Other']
      },
      description: String
    },
    corrective_action: String,
    capa: {
      initiated: { type: Boolean, default: false },
      number: String,
      details: String
    },
    action_taken: String,
    completion_details: {
      name: String,
      signature: String,
      date: Date
    }
  },

  // Customer Communication
  customer_communication: {
    response_date: Date,
    mode: {
      type: String,
      enum: ['Email', 'Call', 'Letter', 'Other']
    },
    summary: String,
    attachments: [String] // References to communication documents
  },

  // Risk Management
  risk_management: {
    update_required: { type: Boolean, default: false },
    details: String
  },

  // Complaint Closure
  closure: {
    final_disposition: {
      type: String,
      enum: ['Confirmed Device Defect', 'No Fault Found',
        'Customer Misuse', 'Duplicate Complaint', 'Other']
    },
    reviewed_by: [{
      sr_no: Number,
      name: String,
      designation: String,
      signature: String
    }],
    approved_by: {
      qa_head_name: String,
      signature: String,
      date: Date
    },
    closure_comments: String
  }
}, { timestamps: false });

ComplaintSchema.plugin(paginate);
export const ComplaintModel = mongoose.model('complaint', ComplaintSchema);
