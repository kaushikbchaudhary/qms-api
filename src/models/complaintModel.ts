import mongoose, { Schema, Model, Document } from 'mongoose';
import paginate from './plugins/paginate';
import { generateComplaintNumber } from '../utils/common';

const ComplaintSchema: Schema = new Schema({
  submission_date: {
    type: Date,
    default: Date.now
  },
  complaint_number: {
    type: Number,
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
  }
}, { timestamps: false });

ComplaintSchema.plugin(paginate);
export const ComplaintModel = mongoose.model('complaint', ComplaintSchema);
