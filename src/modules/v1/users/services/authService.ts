
import jwt, { SignOptions } from 'jsonwebtoken';
import twilio from 'twilio';
import crypto from 'crypto';
import User from "../../../../models/userModal";
import config from '../../../../utils/config';
import sgMail from '@sendgrid/mail';
import {createError} from "../../../../utils/createError";
import { verifyPassword } from "../../../../utils/password";
import { sendPasswordResetEmail } from '../services/passwordMailer';
sgMail.setApiKey(config.email.sgMail.apiKey!);

// Initialize Twilio client
const twilioClient = twilio(config.sms.twilio.sid, config.sms.twilio.authToken);

class AuthService {
    private generateToken(user: any) {
        const payload = {
            id: user.id,
            role: user.role
        };

        const secretKey = config.jwt.secret;

        if (!secretKey) {
            throw new Error('JWT secret is not configured.');
        }

        const signOptions: SignOptions = {
            expiresIn: config.jwt.expiresIn as any,
            algorithm: 'HS256',
        };

        return jwt.sign(payload, secretKey, signOptions);
    }

    async generateOTP(user: any, method: 'sms' | 'email') {
        // Generate 6-digit OTP
        const otp = config.app.env === 'development' || config.app.env === 'test' ? '123456' : crypto.randomInt(100000, 999999).toString();
        const otpExpires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

        user.otp = otp;
        user.otpExpires = otpExpires;
        await user.save({ validateBeforeSave: false });

        // Send OTP via SMS or Email
        if (method === 'sms') {
            // await this.sendSMSOTP(user.countryCode + user.contact, otp);
        } else {
            await this.sendEmailOTP(user.emailId, otp);
        }

        return { otp, otpExpires };
    }

    async sendSMSOTP(phoneNumber: string, otp: string) {
        await twilioClient.messages.create({
            body: `Your OTP is: ${otp}`,
            from: config.sms.twilio.phoneNumber,
            to: phoneNumber
        });
    }

    async sendEmailOTP(email: string, otp: string) {
        // Email content
        const msg = {
            to: email,
            from: config.email.sgMail.from!,
            templateId: config.email.sgMail.templateId!,
            dynamic_template_data: { otp }
        }
        try{
            if (config.app.env !== 'development' && config.app.env !== 'test') {
                await sgMail.send(msg);
            }
        } catch (err: any) {
            throw createError('EMAIL_SEND_FAILED')
        }
    }

    async verifyOTP(identifier: string, otp: string) {
        // Find user by email or contact
        const user:any = await User.findOne({
            $or: [
                { emailId: identifier },
                { contact: identifier }
            ]
        }).select('+otp +otpExpires');

        if (!user || user.otp !== otp || user.otpExpires < new Date()) {
            throw createError('INVALID_OTP_EXPIRED');
        }

        // Clear OTP fields
        user.otp = undefined;
        user.otpExpires = undefined;
        user.isVerified = true;
        await user.save({ validateBeforeSave: false });

        const token = this.generateToken(user);
        return { user, token };
    }

    async verifyPasswordCredentials(email: string, password: string) {
        const emailId = email?.toLowerCase?.().trim();
        if (!emailId) {
            throw createError('INVALID_CREDENTIALS');
        }

        const user: any = await User.findOne({ emailId }).select('+password');

        if (!user) {
            throw createError('INVALID_CREDENTIALS');
        }

        if (!user.password) {
            user.password = '000000';
            user.isPasswordTemporary = true;
            await user.save();
        }

        const storedPassword = user.password;

        if (!verifyPassword(password, storedPassword)) {
            throw createError('INVALID_CREDENTIALS');
        }

        if (!user.isVerified) {
            user.isVerified = true;
            await user.save({ validateBeforeSave: false });
        }

        user.password = undefined;

        const token = this.generateToken(user);

        return { user, token };
    }

    async requestPasswordReset(email: string) {
        const normalizedEmail = email?.toLowerCase?.().trim();
        if (!normalizedEmail) {
            throw createError('INVALID_INPUT', 'Email is required.');
        }

        const user: any = await User.findOne({ emailId: normalizedEmail })
            .select('firstName lastName emailId passwordResetToken passwordResetExpires');

        if (!user) {
            throw createError('USER_NOT_FOUND');
        }

        const rawToken = crypto.randomBytes(32).toString('hex');
        const hashedToken = crypto.createHash('sha256').update(rawToken).digest('hex');

        user.passwordResetToken = hashedToken;
        user.passwordResetExpires = new Date(Date.now() + 60 * 60 * 1000);
        await user.save({ validateBeforeSave: false });

        await sendPasswordResetEmail({
            email: user.emailId,
            name: [user.firstName, user.lastName].filter(Boolean).join(' ') || undefined,
            token: rawToken,
        });
    }

    async resetPassword(token: string, newPassword: string) {
        if (!token) {
            throw createError('INVALID_INPUT', 'Reset token is required.');
        }

        const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
        const user: any = await User.findOne({
            passwordResetToken: hashedToken,
            passwordResetExpires: { $gt: new Date() },
        }).select('+password');

        if (!user) {
            throw createError('PASSWORD_RESET_TOKEN_INVALID');
        }

        user.password = newPassword;
        user.passwordResetToken = undefined;
        user.passwordResetExpires = undefined;
        user.isPasswordTemporary = false;
        await user.save();

        const authToken = this.generateToken(user);
        return { user, token: authToken };
    }
}

export default new AuthService();
