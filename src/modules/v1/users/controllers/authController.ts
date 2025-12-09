import { NextFunction, Request, Response } from 'express';

import User from "../../../../models/userModal";
import authService from "../services/authService";
import {clearAuthCookies, setAccessTokenCookie, setRefreshTokenCookie, setSessionIdCookie} from "../../../../utils/cookie";
import {createError} from "../../../../utils/createError";
import {successResponse} from "../../../../utils/httpResponse";
import { getSiteConfig } from "../../siteConfig/services/siteConfigService";
import { LoginMode } from "../../../../models/siteConfigModel";
import { listActiveSessions } from "../services/sessionService";
import config from "../../../../utils/config";

const ensureLoginMode = async (requiredMode: LoginMode) => {
    const config = await getSiteConfig();
    const mode = config?.loginMode ?? 'OTP';
    if (mode !== requiredMode) {
        throw createError('LOGIN_METHOD_DISABLED');
    }
    return config;
};

class AuthController {
    constructor() {
        this.requestOTP = this.requestOTP.bind(this);
        this.verifyOTP = this.verifyOTP.bind(this);
        this.loginWithPassword = this.loginWithPassword.bind(this);
        this.logout = this.logout.bind(this);
        this.requestPasswordReset = this.requestPasswordReset.bind(this);
        this.resetPassword = this.resetPassword.bind(this);
        this.refresh = this.refresh.bind(this);
        this.listSessions = this.listSessions.bind(this);
        this.logoutAll = this.logoutAll.bind(this);
        this.logoutDevice = this.logoutDevice.bind(this);
    }

    private buildSessionContext(req: Request) {
        const userAgent = req.headers['user-agent'] as string | undefined;
        const deviceName = (req.headers['x-device-name'] as string | undefined)?.trim() || userAgent || 'Unknown device';

        return {
            deviceName,
            ipAddress: (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.ip,
            userAgent,
        };
    }

    private setAuthCookies(res: Response, accessToken: string, refreshToken: string, sessionId: string) {
        setAccessTokenCookie(res, accessToken);
        setRefreshTokenCookie(res, refreshToken);
        setSessionIdCookie(res, sessionId);
    }

    async requestOTP(req: Request, res: Response) {
            await ensureLoginMode('OTP');
            const { email, countryCode, contact } = req.body;
            const emailId = email?.toLowerCase().trim() || null;
            // Find user by email or contact
            const user = await User.findOne({
                $or: [
                    { emailId },
                    { contact, countryCode }
                ]
            });
            if (!user) {
                throw createError('USER_NOT_FOUND');
            }
            // Determine OTP method
            const method = emailId ? 'email' : 'sms';
            await authService.generateOTP(user, method);
            successResponse(res, `OTP sent to your ${method === 'email' ? 'email' : 'phone'}`);
    }

    async verifyOTP(req: Request, res: Response) {
            await ensureLoginMode('OTP');
            const { email, countryCode, contact, otp } = req.body;
            const emailId = email?.toLowerCase().trim() || null;
            const identifier = emailId || contact;
            if (!identifier || !otp) {
                throw createError('IDENTIFIER_OTP_NOT_PROVIDED');
            }
        const context = this.buildSessionContext(req);
        const { user, accessToken, refreshToken, session } = await authService.verifyOTP(identifier, otp, context);
        const sessionId = (session as any)?._id?.toString?.() ?? (session as any)?.id;
        this.setAuthCookies(res, accessToken, refreshToken, sessionId);
        successResponse(res, `OTP Verified successfully`, {
            user,
            token: accessToken,
            refreshToken,
            sessionId,
        });
    }

    async loginWithPassword(req: Request, res: Response) {
        const { email, password } = req.body;
        await ensureLoginMode('PASSWORD');

        const context = this.buildSessionContext(req);
        const { user, accessToken, refreshToken, session } = await authService.verifyPasswordCredentials(email, password, context);
        const sessionId = (session as any)?._id?.toString?.() ?? (session as any)?.id;
        this.setAuthCookies(res, accessToken, refreshToken, sessionId);
        successResponse(res, 'Logged in successfully.', {
            user,
            token: accessToken,
            refreshToken,
            sessionId,
        });
    }

    async logout(req: Request, res: Response) {
        const sessionId = (req as any)?.authSessionId as string | undefined;
        const userId = (req as any)?.user?._id?.toString?.() ?? (req as any)?.user?.id;
        if (sessionId && userId) {
            await authService.logoutSession(sessionId, userId);
        }
        clearAuthCookies(res);
        successResponse(res,'Logged out successfully')
    }

    async requestPasswordReset(req: Request, res: Response) {
        const { email } = req.body ?? {};
        if (!email) {
            throw createError('INVALID_INPUT', 'Email is required.');
        }
        await authService.requestPasswordReset(email);
        successResponse(res, 'Password reset instructions sent to your email.');
    }

    async resetPassword(req: Request, res: Response) {
        const { token, password } = req.body ?? {};
        if (!token || !password) {
            throw createError('INVALID_INPUT', 'Token and password are required.');
        }

        const context = this.buildSessionContext(req);
        const { user, accessToken, refreshToken, session } = await authService.resetPassword(token, password, context);
        const sessionId = (session as any)?._id?.toString?.() ?? (session as any)?.id;
        this.setAuthCookies(res, accessToken, refreshToken, sessionId);
        successResponse(res, 'Password updated successfully.', {
            user,
            token: accessToken,
            refreshToken,
            sessionId,
        });
    }

    async refresh(req: Request, res: Response, next: NextFunction) {
        try {
            const bodyToken = (req.body?.refreshToken as string | undefined)?.trim();
            const cookieToken = req.cookies?.[config.jwt.refreshCookie.name];
            const refreshToken = bodyToken || cookieToken;
            const sessionIdFromBody = (req.body?.sessionId as string | undefined)?.trim();
            const sessionId = sessionIdFromBody || req.cookies?.[config.jwt.sessionCookie.name];

            if (!refreshToken || !sessionId) {
                throw createError('INVALID_REFRESH');
            }

            const context = this.buildSessionContext(req);
            const { user, accessToken, refreshToken: rotatedToken, session } = await authService.refreshTokens({
                sessionId,
                refreshToken,
                context,
            });

            const rotatedSessionId = (session as any)?._id?.toString?.() ?? (session as any)?.id;
            this.setAuthCookies(res, accessToken, rotatedToken, rotatedSessionId);
            successResponse(res, 'Session refreshed successfully.', {
                user,
                token: accessToken,
                refreshToken: rotatedToken,
                sessionId: rotatedSessionId,
            });
        } catch (error) {
            clearAuthCookies(res);
            return next(error);
        }
    }

    async listSessions(req: Request, res: Response) {
        const userId = (req as any)?.user?._id?.toString?.() ?? (req as any)?.user?.id;
        const currentSessionId = (req as any)?.authSessionId ?? req.cookies?.[config.jwt.sessionCookie.name];
        const sessions = await listActiveSessions(userId);
        successResponse(res, 'Active sessions fetched successfully.', sessions.map((session) => ({
            sessionId: (session as any)?._id?.toString?.() ?? (session as any)?.id,
            deviceName: session.deviceName,
            ipAddress: session.ipAddress,
            userAgent: session.userAgent,
            createdAt: session.createdAt,
            lastUsedAt: session.lastUsedAt,
            isCurrent: currentSessionId
                ? currentSessionId === ((session as any)?._id?.toString?.() ?? (session as any)?.id)
                : false,
        })));
    }

    async logoutAll(req: Request, res: Response) {
        const userId = (req as any)?.user?._id?.toString?.() ?? (req as any)?.user?.id;
        const currentSessionId = (req as any)?.authSessionId ?? req.cookies?.[config.jwt.sessionCookie.name];
        await authService.logoutAllSessions(userId, currentSessionId ? { excludeSessionId: currentSessionId } : undefined);
        successResponse(res, 'Logged out from other devices.');
    }

    async logoutDevice(req: Request, res: Response) {
        const userId = (req as any)?.user?._id?.toString?.() ?? (req as any)?.user?.id;
        const sessionId = req.params?.sessionId;
        if (!sessionId) {
            throw createError('SESSION_NOT_FOUND');
        }
        const currentSessionId = (req as any)?.authSessionId ?? req.cookies?.[config.jwt.sessionCookie.name];
        if (currentSessionId && currentSessionId === sessionId) {
            throw createError('CANNOT_LOGOUT_CURRENT_SESSION');
        }
        await authService.logoutDeviceSession(userId, sessionId);
        successResponse(res, 'Device session revoked successfully.');
    }
}

export default new AuthController();
