import mongoose, {Query} from 'mongoose';
import mongooseLeanGetters from 'mongoose-lean-getters';
import {role} from "../constants/common";
import { encryptSync, decryptSync } from "../utils/cipher";
import paginate from "./plugins/paginate";
import { hashPassword } from "../utils/password";
const mongooseLeanId = require('mongoose-lean-id');

const options = {
    typeKey: 'type' as const,
    id: true,
    _id: true,
    versionKey: false,
    timestamps: {
        createdAt: true,
        updatedAt: 'modifiedAt',
        select: false,
    },
    toObject: { virtuals: true, getters: true, setters: true },
    toJSON: {
        virtuals: true,
        versionKey: false,
        getters: true,
        setters: true,
    },
    runSettersOnQuery: true,
};

export const userSchema = new mongoose.Schema(
    {
        firstName: {
            type: String,
            required: [true, 'firstNameIsRequired'],
            set: encryptSync,
            get: decryptSync,
        },
        middleName: {
            type: String,
            set: encryptSync,
            get: decryptSync,
        },
        lastName: {
            type: String,
            required: [true, 'lastNameIsRequired'],
            set: encryptSync,
            get: decryptSync,
        },
        profilePicture: {
            type: Object,
        },
        signature: {
            filename: {
                type: String,
                trim: true,
            },
            path: {
                type: String,
                trim: true,
            },
            uploadedAt: {
                type: Date,
                default: Date.now,
            },
        },
        role: {
            type: [String],
            enum: [
                role.super_admin,
                role.support,
                role.production,
                role.software,
                role.design_development,
                role.devops,
                role.clinical_research,
                role.ai_ml_team,
                role.qc_team,
                role.quality_assurance,
                role.quality_analyst_software,
                role.qa_hardware,
                role.engineering_maintenance,
                role.embedded_hardware_firmware,
                role.regulatory_affairs,
                role.store_inventory,
                role.sales_marketing,
            ],
        },
        contact: {
            type: String,
            required: true,
            set: encryptSync,
            get: decryptSync,
            index: { unique: true, sparse: true },
        },
        countryCode: {
            type: String,
            required: true,
            set: encryptSync,
            get: decryptSync,
        },
        organization: {
            type: String,
            require: false,
            set: encryptSync,
            get: decryptSync,
        },
        searchText: {
            type: String,
            index: true,
            trim: true,
        },
        emailId: {
            type: String,
            set: encryptSync, // Make sure encrypt function is defined
            get: decryptSync, // Make sure decrypt function is defined
            unique: true,
            sparse: true,
            // index: { unique: true, sparse: true },//MongoDB would enforce the unique constraint on null values as well,
            // match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'], // Validates email format
            trim: true, // Trims whitespace from email
        },
        loginLimit: {
            type: Number,
        },
        loginLimitDate: {
            type: Date,
        },
        password: {
            type: String,
            select: false,
        },
        passwordChangedAt: {
            type: Date,
        },
        isPasswordTemporary: {
            type: Boolean,
            default: true,
        },
        passwordResetToken: {
            type: String,
            select: false,
        },
        passwordResetExpires: {
            type: Date,
            select: false,
        },
        // Soft delete lifecycle
        isDeleted: {
            type: Boolean,
            default: false,
            index: true,
        },
        deletedAt: {
            type: Date,
            default: null,
        },
        deletedReason: {
            type: String,
            trim: true,
            default: null,
        },
        restoredAt: {
            type: Date,
            default: null,
        },
        restoredBy: {
            type: mongoose.Schema.Types.Mixed,
            default: null,
        },
        auditLog: [
            {
                type: {
                    type: String,
                    trim: true,
                    required: true,
                },
                at: {
                    type: Date,
                    default: Date.now,
                },
                by: mongoose.Schema.Types.Mixed,
                meta: mongoose.Schema.Types.Mixed,
            }
        ],
        otp: {
            type: String,
            select: false
        },
        otpExpires: {
            type: Date,
            select: false
        },
        isVerified: {
            type: Boolean,
            default: false
        },
        active: {
            type: Boolean,
            default: true,
            select: false,
        },
    },
    options
);

const SEARCH_FIELDS = ['firstName', 'middleName', 'lastName', 'emailId', 'contact', 'organization'] as const;

const safeDecrypt = (value: unknown): string => {
    if (typeof value !== 'string' || value.length === 0) {
        return '';
    }

    try {
        return decryptSync(value);
    } catch (error) {
        return value;
    }
};

const buildSearchText = (doc: Record<string, any>): string => {
    const parts = SEARCH_FIELDS.map((field) => safeDecrypt(doc[field])).filter(Boolean);
    return parts.join(' ').trim().toLowerCase();
};

userSchema.pre(/^find/, function (this: Query<any, any>, next) {
    const options: any = this.getOptions ? this.getOptions() : {};
    if (options && options.includeDeleted) {
        return next();
    }
    this.where({ active: { $ne: false }, isDeleted: { $ne: true } });
    next();
});

userSchema.pre('save', function (next) {
    const user: any = this;
    user.searchText = buildSearchText(user);

    if (!user.isModified('password') || typeof user.password !== 'string' || user.password.length === 0) {
        return next();
    }

    user.password = hashPassword(user.password);
    user.passwordChangedAt = new Date();
    next();
});

userSchema.pre('findOneAndUpdate', async function (this: any, next) {
    const update: any = this.getUpdate() || {};
    const setPayload = update.$set ?? update;

    const shouldUpdateSearchText = SEARCH_FIELDS.some((field) => setPayload[field] !== undefined);

    if (!shouldUpdateSearchText) {
        return next();
    }

    const currentDoc = await this.model.findOne(this.getQuery()).lean();

    if (!currentDoc) {
        return next();
    }

    const mergedDoc: Record<string, any> = { ...currentDoc };
    SEARCH_FIELDS.forEach((field) => {
        if (setPayload[field] !== undefined) {
            mergedDoc[field] = setPayload[field];
        }
    });

    const searchText = buildSearchText(mergedDoc);

    if (!update.$set) {
        update.$set = {};
    }

    update.$set.searchText = searchText;
    this.setUpdate(update);

    next();
});

userSchema.plugin(mongooseLeanId);
userSchema.plugin(mongooseLeanGetters);
userSchema.plugin(paginate);
const User = mongoose.model('user', userSchema);
// transactionController.create(User);
export default User;
