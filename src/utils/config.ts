import { z } from 'zod';
import dotenv from 'dotenv';

// Initialize environment variables
dotenv.config( { override: true , debug: true });

// Schema for environment variable validation
const envSchema = z.object({
    // MongoDB Configuration
    MONGO_URI: z.string().min(1, "MongoDB URI is required"),

    // Encryption Configuration
    ENCRYPTION_KEY: z.string().min(16, "ENCRYPTION_KEY must be at least 16 characters"),
    IV_STRING: z.string().min(12, "IV_STRING must be at least 12 characters"),

    // JWT Configuration
    JWT_SECRET: z.string().min(32, "JWT secret must be at least 32 characters"),
    JWT_ACCESS_EXPIRES_IN: z.string().default("10m"),
    JWT_REFRESH_EXPIRES_IN: z.string().default("60d"),
    COOKIE_DOMAIN: z.string().optional(),

    // OTP Configuration
    OTP_EXPIRES_MINUTES: z.coerce.number().default(10),
    OTP_LENGTH: z.coerce.number().default(6),

    // Twilio Configuration (for SMS OTP)
    TWILIO_SID: z.string().optional(),
    TWILIO_AUTH_TOKEN: z.string().optional(),
    TWILIO_PHONE_NUMBER: z.string().optional(),

    // Email Configuration (for Email OTP)
    EMAIL_HOST: z.string().optional(),
    EMAIL_PORT: z.coerce.number().optional(),
    EMAIL_USER: z.string().optional(),
    EMAIL_PASSWORD: z.string().optional(),
    EMAIL_FROM: z.string().optional(),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: z.coerce.number().optional(),
    SMTP_SECURE: z
        .string()
        .optional()
        .transform((val) => (typeof val === 'string' ? ['1', 'true', 'yes'].includes(val.toLowerCase()) : undefined)),
    SMTP_USER: z.string().optional(),
    SMTP_PASSWORD: z.string().optional(),
    SMTP_FROM: z.string().optional(),

    // Google Cloud Secret Manager (for encryption)
    GOOGLE_PROJECT_ID: z.string().optional(),
    GOOGLE_SECRET_MANAGER_NAME: z.string().optional(),
    GOOGLE_SECRET_MANAGER_VERSION: z.string().optional(),

    // Redis Configuration
    REDIS_HOST: z.string().default("localhost"),
    REDIS_PORT: z.coerce.number().default(6379),
    REDIS_PASSWORD: z.string().optional(),
    REDIS_URL: z.string().optional(),
    REDIS_DB: z.coerce.number().optional(),

    // Application Configuration
    NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
    PORT: z.coerce.number().default(3000),
    APP_BASE_URL: z.string().optional(),
    PASSWORD_RESET_URL: z.string().optional(),
    API_PREFIX: z.string().default("/api/v1"),
    ALLOW_ORING: z
        .string()
        .optional()
        .transform(val => val?.split(',').map(url => url.trim()).filter(Boolean) ?? []),

    // Integrations
    TEAMS_WEBHOOK_URL: z.string().url().optional(),
    TEAMS_STORE_WEBHOOK_URL: z.string().url().optional(),

    // Device lifecycle service (inventory)
    DEVICE_API_BASE_URL: z.string().url().optional(),
    DEVICE_API_TOKEN: z.string().optional(),
});

const parseDurationToMs = (value: string | number | undefined, fallbackMs: number): number => {
    if (typeof value === 'number' && Number.isFinite(value)) {
        return value;
    }

    if (typeof value !== 'string' || value.trim().length === 0) {
        return fallbackMs;
    }

    const trimmed = value.trim().toLowerCase();

    // Support raw millisecond numbers
    const numeric = Number(trimmed);
    if (!Number.isNaN(numeric) && Number.isFinite(numeric)) {
        return numeric;
    }

    const match = trimmed.match(/^(\d+)\s*([smhd])$/);
    if (!match) {
        return fallbackMs;
    }

    const amount = Number(match[1]);
    const unit = match[2];

    const unitMs: Record<string, number> = {
        s: 1000,
        m: 60 * 1000,
        h: 60 * 60 * 1000,
        d: 24 * 60 * 60 * 1000,
    };

    return amount * (unitMs[unit] ?? 1) || fallbackMs;
};

// Validate environment variables
const env = envSchema.safeParse(process.env);

if (!env.success) {
    console.error("Invalid environment variables:", env.error.flatten().fieldErrors);
    throw new Error("Invalid environment variables");
}

// Resolve base URLs for application links
const resolvedBaseUrl =
  env.success && env.data.APP_BASE_URL
    ? env.data.APP_BASE_URL.replace(/\/+$/, '')
    : env.data.NODE_ENV === 'development'
      ? 'http://localhost:3000'
      : '';

const resolvedPasswordResetUrl =
  env.success && env.data.PASSWORD_RESET_URL
    ? env.data.PASSWORD_RESET_URL
    : resolvedBaseUrl
      ? `${resolvedBaseUrl}/auth/reset-password`
      : '/auth/reset-password';

const accessExpiresIn = env.success ? env.data.JWT_ACCESS_EXPIRES_IN : '10m';
const refreshExpiresIn = env.success ? env.data.JWT_REFRESH_EXPIRES_IN : '60d';

const accessTokenTtlMs = parseDurationToMs(accessExpiresIn, 10 * 60 * 1000);
const refreshTokenTtlMs = parseDurationToMs(refreshExpiresIn, 60 * 24 * 60 * 60 * 1000);

// Application configuration
const config = {
    // Database
    db: {
        uri: env.data.MONGO_URI,
        options: {
            autoIndex: env.data.NODE_ENV === "development"
        }
    },

    // Authentication
    jwt: {
        secret: env.data.JWT_SECRET,
        accessExpiresIn,
        refreshExpiresIn,
        accessTokenTtlMs,
        refreshTokenTtlMs,
        cookie: {
            name: "jwt_qms",
            maxAgeMs: accessTokenTtlMs,
            httpOnly: true,
            secure: env.data.NODE_ENV !== "development",
            sameSite: "lax" as const,
            domain: env.data.COOKIE_DOMAIN
        },
        refreshCookie: {
            name: "jwt_qms_refresh",
            maxAgeMs: refreshTokenTtlMs,
            httpOnly: true,
            secure: env.data.NODE_ENV !== "development",
            sameSite: "strict" as const,
            domain: env.data.COOKIE_DOMAIN
        },
        sessionCookie: {
            name: "qms_session_id",
            maxAgeMs: refreshTokenTtlMs,
            httpOnly: true,
            secure: env.data.NODE_ENV !== "development",
            sameSite: "lax" as const,
            domain: env.data.COOKIE_DOMAIN
        }
    },

    // OTP
    otp: {
        length: env.data.OTP_LENGTH,
        expiresMinutes: env.data.OTP_EXPIRES_MINUTES,
        charset: "0123456789" // Numeric OTPs
    },

    // SMS (Twilio)
    sms: {
        provider: "twilio",
        twilio: {
            sid: env.data.TWILIO_SID,
            authToken: env.data.TWILIO_AUTH_TOKEN,
            phoneNumber: env.data.TWILIO_PHONE_NUMBER
        }
    },

    // Email
    email: {
        provider: "sgMail",
        sgMail: {
            apiKey: process.env.SENDGRID_API_KEY,
            from:  process.env.FROM_EMAIL,
            templateId: process.env.SENDGRID_TEMPLATE_ID_EMAIL_LOGIN_OTP
        },
        smtp: {
            host: env.data.SMTP_HOST,
            port: env.data.SMTP_PORT,
            secure: env.data.SMTP_SECURE === true
                ? true
                : env.data.SMTP_PORT === 465
                    ? true
                    : undefined,
            user: env.data.SMTP_USER,
            pass: env.data.SMTP_PASSWORD,
            from: env.data.SMTP_FROM ?? env.data.EMAIL_FROM,
        }
    },

    // Redis
    redis: {
        url: env.data.REDIS_URL ?? `redis://${env.data.REDIS_HOST}:${env.data.REDIS_PORT}`,
        db: env.data.REDIS_DB,
        password: env.data.REDIS_PASSWORD
    },

    // App
    app: {
        env: env.data.NODE_ENV,
        port: env.data.PORT,
        apiPrefix: env.data.API_PREFIX,
        allowOring: env.data.ALLOW_ORING.length
            ? env.data.ALLOW_ORING
            : env.data.NODE_ENV === 'development'
                ? ['http://localhost:3000']
                : [],
        publicBaseUrl: resolvedBaseUrl,
        passwordResetUrl: resolvedPasswordResetUrl,
    },

    // Integrations
    integrations: {
        teamsWebhookUrl: env.data.TEAMS_WEBHOOK_URL,
        storeWebhookUrl: env.data.TEAMS_STORE_WEBHOOK_URL,
        deviceService: {
            baseUrl: env.data.DEVICE_API_BASE_URL,
            token: env.data.DEVICE_API_TOKEN,
        }
    },

    // Secrets Management
    secrets: {
        provider: env.data.GOOGLE_PROJECT_ID ? "google" : "local",
        google: {
            projectId: env.data.GOOGLE_PROJECT_ID,
            secretName: env.data.GOOGLE_SECRET_MANAGER_NAME,
            version: env.data.GOOGLE_SECRET_MANAGER_VERSION
        },
        encryption:{
            key: process.env.ENCRYPTION_KEY || '',
            iv: process.env.IV_STRING || ''
        }
    }
};

// Export types
export type Config = typeof config;
export type EnvSchema = z.infer<typeof envSchema>;

export default config;
