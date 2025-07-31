import { Request, Response } from 'express';

import User from "../../../../models/userModal";
import authService from "../services/authService";
import {clearTokenCookie, setTokenCookie} from "../../../../utils/cookie";
import {createError} from "../../../../utils/createError";
import {successResponse} from "../../../../utils/httpResponse";

class AuthController {
    async requestOTP(req: Request, res: Response) {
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
            const otpDetail = await authService.generateOTP(user, method);
            console.log('otpDetail:',otpDetail)
            successResponse(res, `OTP sent to your ${method === 'email' ? 'email' : 'phone'}`);
    }

    async verifyOTP(req: Request, res: Response) {
            const { email, countryCode, contact, otp } = req.body;
            const emailId = email?.toLowerCase().trim() || null;
            const identifier = emailId || contact;
            if (!identifier || !otp) {
                throw createError('IDENTIFIER_OTP_NOT_PROVIDED');
            }
            const { user, token } = await authService.verifyOTP(identifier, otp);
            // Set JWT in HTTP-only cookie
            setTokenCookie(res, token);
            successResponse(res, `OTP Verified successfully`, user);
    }

    async logout(req: Request, res: Response) {
        // Implement any token invalidation logic if needed
        // Clear the HTTP-only cookie
        clearTokenCookie(res);
        successResponse(res,'Logged out successfully')
    }
}

export default new AuthController();