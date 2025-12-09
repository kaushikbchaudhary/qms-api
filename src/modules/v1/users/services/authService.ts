
import twilio from 'twilio';
import crypto from 'crypto';
import User from "../../../../models/userModal";
import config from '../../../../utils/config';
import sgMail from '@sendgrid/mail';
import {createError} from "../../../../utils/createError";
import { verifyPassword } from "../../../../utils/password";
import { sendPasswordResetEmail } from '../services/passwordMailer';
import {
    createSession,
    deleteSessionById,
    deleteUserSessions,
    findSessionById,
    SessionContext,
    verifyRefreshToken
} from "./sessionService";
import { generateAccessToken, generateRefreshToken } from "../../../../utils/jwt";
import { getPermissionsForRoles } from '../../../../utils/permissionRegistry';
sgMail.setApiKey(config.email.sgMail.apiKey!);

// Initialize Twilio client
const twilioClient = twilio(config.sms.twilio.sid, config.sms.twilio.authToken);

class AuthService {
    private async buildUserPayload(user: any) {
        const plain =
            typeof user?.toObject === 'function'
                ? user.toObject({ getters: true })
                : { ...user };
        const roles: string[] = Array.isArray(plain.role)
            ? plain.role
            : plain.role
            ? [plain.role]
            : [];
        plain.permissions = await getPermissionsForRoles(roles);
        return plain;
    }

    private async issueSessionAndTokens(user: any, context: SessionContext) {
        const refreshToken = generateRefreshToken();
        const session = await createSession({
            userId: (user.id ?? user._id)?.toString(),
            refreshToken,
            context,
        });

        const sessionId = (session as any)?._id?.toString?.() ?? String((session as any)?._id);
        const accessToken = generateAccessToken({
            id: (user.id ?? user._id)?.toString(),
            role: user.role ?? [],
            sessionId,
        });

        return { accessToken, refreshToken, session };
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

    async verifyOTP(identifier: string, otp: string, context: SessionContext = {}) {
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

        const auth = await this.issueSessionAndTokens(user, context);
        const userPayload = await this.buildUserPayload(user);
        return { user: userPayload, ...auth };
    }

    async verifyPasswordCredentials(email: string, password: string, context: SessionContext = {}) {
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

        const auth = await this.issueSessionAndTokens(user, context);
        const userPayload = await this.buildUserPayload(user);
        return { user: userPayload, ...auth };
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

    async resetPassword(token: string, newPassword: string, context: SessionContext = {}) {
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

        const auth = await this.issueSessionAndTokens(user, context);
        const sessionId = (auth.session as any)?._id?.toString?.() ?? String((auth.session as any)?._id);
        await deleteUserSessions((user.id ?? user._id)?.toString(), {
            excludeSessionId: sessionId,
        });
        const userPayload = await this.buildUserPayload(user);
        return { user: userPayload, ...auth };
    }

    async refreshTokens({
        sessionId,
        refreshToken,
        context,
    }: {
        sessionId: string;
        refreshToken: string;
        context: SessionContext;
    }) {
        if (!sessionId || !refreshToken) {
            throw createError('INVALID_REFRESH');
        }

        const session = await findSessionById(sessionId);
        if (!session || session.expiresAt <= new Date()) {
            if (session) {
                await deleteSessionById(sessionId);
            }
            throw createError('INVALID_REFRESH');
        }

        const matches = await verifyRefreshToken(session, refreshToken);
        if (!matches) {
            await deleteSessionById(sessionId);
            throw createError('INVALID_REFRESH');
        }

        const user = await User.findById(session.userId);
        if (!user) {
            await deleteSessionById(sessionId);
            throw createError('UNAUTHORIZED');
        }

        await deleteSessionById(sessionId);

        const auth = await this.issueSessionAndTokens(user, context);
        const userPayload = await this.buildUserPayload(user);
        return { user: userPayload, ...auth };
    }

    async logoutSession(sessionId: string, userId: string) {
        if (!sessionId || !userId) {
            return;
        }
        const session = await findSessionById(sessionId);
        if (!session) return;
        if (session.userId.toString() !== userId.toString()) {
            throw createError('UNAUTHORIZED');
        }
        await deleteSessionById(sessionId);
    }

    async logoutAllSessions(userId: string, options?: { excludeSessionId?: string }) {
        if (!userId) return;
        await deleteUserSessions(userId, options);
    }

    async logoutDeviceSession(userId: string, sessionId: string) {
        if (!sessionId || !userId) {
            throw createError('INVALID_REFRESH');
        }
        const session = await findSessionById(sessionId);
        if (!session) {
            return;
        }
        if (session.userId.toString() !== userId.toString()) {
            throw createError('UNAUTHORIZED');
        }
        await deleteSessionById(sessionId);
    }
}

export default new AuthService();
