// src/utils/cookie.ts
import { Response } from 'express';
import config from './config';

export const setTokenCookie = (res: Response, token: string) => {
    res.cookie(config.jwt.cookie.name, token, {
        expires: new Date(Date.now() + config.jwt.cookie.maxAge),
        httpOnly: config.jwt.cookie.httpOnly,
        secure: config.jwt.cookie.secure,
        sameSite: config.jwt.cookie.sameSite,
        maxAge: 30 * 24 * 60 * 60 * 1000,
        path: '/', // Explicitly set path
        domain: 'localhost'
        // domain: process.env.NODE_ENV === 'production'
        //     ? '.yourdomain.com' // Production domain with leading dot
        //     : 'localhost' // Development domain
        // domain: config.jwt.cookie.domain
    });
};

export const clearTokenCookie = (res: Response) => {
    res.clearCookie(config.jwt.cookie.name, {
        domain: config.jwt.cookie.domain
    });
};