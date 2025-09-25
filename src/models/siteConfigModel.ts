import mongoose, { Schema } from 'mongoose';

export type LoginMode = 'OTP' | 'PASSWORD';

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
