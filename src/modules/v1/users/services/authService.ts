
import jwt from 'jsonwebtoken';
import twilio from 'twilio';
import crypto from 'crypto';
import User from "../../../../models/userModal";
import config from '../../../../utils/config';
import sgMail from '@sendgrid/mail';
import {createError} from "../../../../utils/createError";
sgMail.setApiKey(config.email.sgMail.apiKey!);

// Initialize Twilio client
const twilioClient = twilio(config.sms.twilio.sid, config.sms.twilio.authToken);

class AuthService {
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

        const payload = {
            id: user.id,
            role:user.role
        };

        const expiresIn = config.jwt.expiresIn;
        const secretKey = 'a5f02ed047817d7a9ffdd20cb450e695';

        // Generate JWT token
        // @ts-ignore
        const token = jwt.sign(
            payload,
            secretKey as string,
            { expiresIn: expiresIn as string | number,
            algorithm: 'HS256' }
        );
        return { user, token };
    }
}

export default new AuthService();