import mongoose, { Schema } from 'mongoose';
import {
    DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS,
    DEFAULT_INVESTIGATION_REQUIREMENTS,
    DEFAULT_CUSTOMER_COMMUNICATION_REQUIREMENTS,
    DEFAULT_COMPLAINT_CLOSURE_REQUIREMENTS,
} from '../constants/formRequirements';

export type LoginMode = 'OTP' | 'PASSWORD';

export interface ComplaintSubmissionRequirementSetting {
    field: string;
    required: boolean;
}

export interface InvestigationRequirementSetting {
    field: string;
    required: boolean;
}

export interface CustomerCommunicationRequirementSetting {
    field: string;
    required: boolean;
}

export interface ComplaintClosureRequirementSetting {
    field: string;
    required: boolean;
}

const ComplaintRequirementSchema = new Schema<ComplaintSubmissionRequirementSetting>(
    {
        field: { type: String, required: true, trim: true },
        required: { type: Boolean, default: true },
    },
    { _id: false }
);

const InvestigationRequirementSchema = new Schema<InvestigationRequirementSetting>(
    {
        field: { type: String, required: true, trim: true },
        required: { type: Boolean, default: true },
    },
    { _id: false }
);

const CustomerCommunicationRequirementSchema = new Schema<CustomerCommunicationRequirementSetting>(
    {
        field: { type: String, required: true, trim: true },
        required: { type: Boolean, default: true },
    },
    { _id: false }
);

const ComplaintClosureRequirementSchema = new Schema<ComplaintClosureRequirementSetting>(
    {
        field: { type: String, required: true, trim: true },
        required: { type: Boolean, default: true },
    },
    { _id: false }
);

const SiteConfigSchema = new Schema({
    _id: {
        type: String,
        default: 'default',
    },
    loginMode: {
        type: String,
        enum: ['OTP', 'PASSWORD'],
        default: 'OTP',
    },
    socketServiceEnabled: {
        type: Boolean,
        default: false,
    },
    complaintSubmissionRequirements: {
        type: [ComplaintRequirementSchema],
        default: () =>
            Object.entries(DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS).map(([field, required]) => ({
                field,
                required,
            })),
    },
    investigationRequirements: {
        type: [InvestigationRequirementSchema],
        default: () =>
            Object.entries(DEFAULT_INVESTIGATION_REQUIREMENTS).map(([field, required]) => ({
                field,
                required,
            })),
    },
    customerCommunicationRequirements: {
        type: [CustomerCommunicationRequirementSchema],
        default: () =>
            Object.entries(DEFAULT_CUSTOMER_COMMUNICATION_REQUIREMENTS).map(([field, required]) => ({
                field,
                required,
            })),
    },
    complaintClosureRequirements: {
        type: [ComplaintClosureRequirementSchema],
        default: () =>
            Object.entries(DEFAULT_COMPLAINT_CLOSURE_REQUIREMENTS).map(([field, required]) => ({
                field,
                required,
            })),
    },
    updatedBy: {
        id: { type: Schema.Types.ObjectId, ref: 'user' },
        name: { type: String, trim: true },
    },
}, {
    timestamps: true,
    versionKey: false,
});

export const SITE_CONFIG_ID = 'default';

const SiteConfigModel = mongoose.model('site_config', SiteConfigSchema);

export default SiteConfigModel;
