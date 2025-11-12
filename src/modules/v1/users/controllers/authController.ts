import { Request, Response } from 'express';

import User from "../../../../models/userModal";
import authService from "../services/authService";
import {clearTokenCookie, setTokenCookie} from "../../../../utils/cookie";
import {createError} from "../../../../utils/createError";
import {successResponse} from "../../../../utils/httpResponse";
import { getSiteConfig } from "../../siteConfig/services/siteConfigService";
import { LoginMode } from "../../../../models/siteConfigModel";

const ensureLoginMode = async (requiredMode: LoginMode) => {
    const config = await getSiteConfig();
    const mode = config?.loginMode ?? 'OTP';
    if (mode !== requiredMode) {
        throw createError('LOGIN_METHOD_DISABLED');
    }
    return config;
};

class AuthController {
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
        const { user, token } = await authService.verifyOTP(identifier, otp);
        // Set JWT in HTTP-only cookie
        setTokenCookie(res, token);
        successResponse(res, `OTP Verified successfully`, {
            user,
            token,
        });
    }

    async loginWithPassword(req: Request, res: Response) {
        const { email, password } = req.body;
        await ensureLoginMode('PASSWORD');

        const { user, token } = await authService.verifyPasswordCredentials(email, password);
        setTokenCookie(res, token);
        successResponse(res, 'Logged in successfully.', {
            user,
            token,
        });
    }

    async logout(req: Request, res: Response) {
        // Implement any token invalidation logic if needed
        // Clear the HTTP-only cookie
        clearTokenCookie(res);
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

        const { user, token: authToken } = await authService.resetPassword(token, password);
        setTokenCookie(res, authToken);
        successResponse(res, 'Password updated successfully.', { user });
    }
}

export default new AuthController();
