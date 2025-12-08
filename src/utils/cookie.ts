// src/utils/cookie.ts
import { Response } from 'express';
import config from './config';

export const setAccessTokenCookie = (res: Response, token: string) => {
    res.cookie(config.jwt.cookie.name, token, {
        expires: new Date(Date.now() + config.jwt.cookie.maxAgeMs),
        httpOnly: config.jwt.cookie.httpOnly,
        secure: config.jwt.cookie.secure,
        sameSite: config.jwt.cookie.sameSite,
        maxAge: config.jwt.cookie.maxAgeMs,
        path: '/',
        domain: config.jwt.cookie.domain,
    });
};

export const setRefreshTokenCookie = (res: Response, token: string) => {
    res.cookie(config.jwt.refreshCookie.name, token, {
        expires: new Date(Date.now() + config.jwt.refreshCookie.maxAgeMs),
        httpOnly: config.jwt.refreshCookie.httpOnly,
        secure: config.jwt.refreshCookie.secure,
        sameSite: config.jwt.refreshCookie.sameSite,
        maxAge: config.jwt.refreshCookie.maxAgeMs,
        path: '/',
        domain: config.jwt.refreshCookie.domain,
    });
};

export const setSessionIdCookie = (res: Response, sessionId: string) => {
    res.cookie(config.jwt.sessionCookie.name, sessionId, {
        expires: new Date(Date.now() + config.jwt.sessionCookie.maxAgeMs),
        httpOnly: config.jwt.sessionCookie.httpOnly,
        secure: config.jwt.sessionCookie.secure,
        sameSite: config.jwt.sessionCookie.sameSite,
        maxAge: config.jwt.sessionCookie.maxAgeMs,
        path: '/',
        domain: config.jwt.sessionCookie.domain,
    });
};

export const clearAuthCookies = (res: Response) => {
    res.clearCookie(config.jwt.cookie.name, {
        domain: config.jwt.cookie.domain,
        path: '/',
    });
    res.clearCookie(config.jwt.refreshCookie.name, {
        domain: config.jwt.refreshCookie.domain,
        path: '/',
    });
    res.clearCookie(config.jwt.sessionCookie.name, {
        domain: config.jwt.sessionCookie.domain,
        path: '/',
    });
};
