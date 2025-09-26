import mongoose, { Schema } from 'mongoose';
import { DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS } from '../constants/formRequirements';

export type LoginMode = 'OTP' | 'PASSWORD';

export interface ComplaintSubmissionRequirementSetting {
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
    complaintSubmissionRequirements: {
        type: [ComplaintRequirementSchema],
        default: () =>
            Object.entries(DEFAULT_COMPLAINT_SUBMISSION_REQUIREMENTS).map(([field, required]) => ({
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
