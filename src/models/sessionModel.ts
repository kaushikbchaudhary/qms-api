import mongoose, { Document, Schema } from 'mongoose';
import mongooseLeanGetters from 'mongoose-lean-getters';
const mongooseLeanId = require('mongoose-lean-id');

export interface SessionDocument extends Document {
    userId: mongoose.Types.ObjectId;
    refreshTokenHash: string;
    deviceName?: string;
    ipAddress?: string;
    userAgent?: string;
    createdAt: Date;
    expiresAt: Date;
    lastUsedAt: Date;
}

const sessionSchema = new Schema<SessionDocument>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'user',
            required: true,
            index: true,
        },
        refreshTokenHash: {
            type: String,
            required: true,
        },
        deviceName: {
            type: String,
            default: 'Unknown device',
            trim: true,
        },
        ipAddress: {
            type: String,
        },
        userAgent: {
            type: String,
        },
        createdAt: {
            type: Date,
            default: () => new Date(),
            immutable: true,
        },
        expiresAt: {
            type: Date,
            required: true,
            index: true,
        },
        lastUsedAt: {
            type: Date,
            default: () => new Date(),
        },
    },
    {
        id: true,
        _id: true,
        versionKey: false,
        timestamps: false,
        toJSON: { virtuals: true, getters: true },
        toObject: { virtuals: true, getters: true },
    }
);

// TTL index to purge expired sessions automatically
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

sessionSchema.plugin(mongooseLeanId);
sessionSchema.plugin(mongooseLeanGetters);

const Session = mongoose.model<SessionDocument>('session', sessionSchema);

export default Session;
