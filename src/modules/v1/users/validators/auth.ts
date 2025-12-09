import { z } from 'zod';

// Common validation schemas
const emailSchema = z.string()
    .email({ message: "Please enter a valid email address" })
    .transform(val => val.toLowerCase().trim());

const contactSchema = z.string()
    .regex(/^[0-9]+$/, { message: "Contact number must contain only digits" })
    .min(8, { message: "Contact number must be at least 8 digits" })
    .max(15, { message: "Contact number cannot exceed 15 digits" });

const countryCodeSchema = z.string()
    .regex(/^\+\d{1,4}$/, { message: "Country code must start with + followed by 1-4 digits" });

const otpSchema = z.string()
    .length(6, { message: "OTP must be exactly 6 digits" })
    .regex(/^[0-9]+$/, { message: "OTP must contain only numbers" });

// Request OTP Schema
export const RequestOTPBody = z.object({
    email: emailSchema.optional(),
    countryCode: countryCodeSchema.optional(),
    contact: contactSchema.optional()
})
    .superRefine((data, ctx) => {
        // Either email or (contact + countryCode) must be provided
        if (!data.email && !(data.contact && data.countryCode)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Either email or contact with country code must be provided",
                path: ["email"]
            });
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Either email or contact with country code must be provided",
                path: ["contact"]
            });
        }

        // Can't provide both email and contact
        if (data.email && data.contact) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Cannot provide both email and contact",
                path: ["email"]
            });
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Cannot provide both email and contact",
                path: ["contact"]
            });
        }

        // Require countryCode when contact is provided
        if (data.contact && !data.countryCode) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Country code is required with contact",
                path: ["countryCode"]
            });
        }
    });

// Verify OTP Schema
export const VerifyOTPBody = z.object({
    email: emailSchema.optional(),
    countryCode: countryCodeSchema.optional(),
    contact: contactSchema.optional(),
    otp: otpSchema
})
    .superRefine((data, ctx) => {
        // Either email or (contact + countryCode) must be provided
        if (!data.email && !(data.contact && data.countryCode)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Either email or contact with country code must be provided",
                path: ["email"]
            });
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Either email or contact with country code must be provided",
                path: ["contact"]
            });
        }

        // Can't provide both email and contact
        if (data.email && data.contact) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Cannot provide both email and contact",
                path: ["email"]
            });
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Cannot provide both email and contact",
                path: ["contact"]
            });
        }

        // Require countryCode when contact is provided
        if (data.contact && !data.countryCode) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: "Country code is required with contact",
                path: ["countryCode"]
            });
        }
    });

// Type Definitions
export type RequestOTPInput = z.infer<typeof RequestOTPBody>;
export type VerifyOTPInput = z.infer<typeof VerifyOTPBody>;

export const LoginWithPasswordBody = z.object({
    email: emailSchema,
    password: z.string().min(6, { message: 'Password must be at least 6 characters' }).max(256, { message: 'Password cannot exceed 256 characters' }),
});

export type LoginWithPasswordInput = z.infer<typeof LoginWithPasswordBody>;

export const ForgotPasswordBody = z.object({
    email: emailSchema,
});

export type ForgotPasswordInput = z.infer<typeof ForgotPasswordBody>;

export const ResetPasswordBody = z.object({
    token: z.string().min(10, { message: 'Reset token is required.' }),
    password: z.string().min(6, { message: 'Password must be at least 6 characters' }).max(256, { message: 'Password cannot exceed 256 characters' }),
});

export type ResetPasswordInput = z.infer<typeof ResetPasswordBody>;

export const RefreshSessionBody = z.object({
    sessionId: z.string().min(5, { message: 'Session ID is required.' }).optional(),
    refreshToken: z.string().min(10, { message: 'Refresh token is required.' }).optional(),
});

export type RefreshSessionInput = z.infer<typeof RefreshSessionBody>;
