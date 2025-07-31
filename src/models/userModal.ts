import mongoose from 'mongoose';
import mongooseLeanGetters from 'mongoose-lean-getters';
import {role} from "../constants/common";
import { encryptSync, decryptSync } from "../utils/cipher";
// import constVariable, { modelNames } from '../utils/const';
// import { decrypt, encrypt } from '../utils/cipher';
// import transactionController from '../controllers/transactionController';
// const i18n = require('../i18n/i18n.config');
const mongooseLeanId = require('mongoose-lean-id');

const options = {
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
        role: {
            type: [String],
            enum: [
                role.super_admin,
                role.support,
                role.admin,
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
        }
    },
    options
);
userSchema.plugin(mongooseLeanId);
userSchema.plugin(mongooseLeanGetters);

const User = mongoose.model('user', userSchema);
// transactionController.create(User);
export default User;

