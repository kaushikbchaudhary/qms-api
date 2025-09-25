// src/utils/cookie.ts
import { Response } from 'express';
import type { CookieOptions } from 'express';
import config from './config';

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

const buildCookieOptions = (res: Response): CookieOptions => {
    const requestHost = res.req?.hostname ?? '';
    const isLocalHost =
        !requestHost ||
        requestHost === 'localhost' ||
        requestHost === '127.0.0.1' ||
        requestHost === '::1';

    const secure = isLocalHost ? false : true;
    const sameSite: CookieOptions['sameSite'] = secure ? 'none' : 'lax';

    const options: CookieOptions = {
        httpOnly: true,
        secure,
        sameSite,
        maxAge: THIRTY_DAYS_MS,
        expires: new Date(Date.now() + THIRTY_DAYS_MS),
        path: '/',
    };

    const configuredDomain = config.jwt.cookie.domain;
    if (configuredDomain && configuredDomain !== 'localhost') {
        options.domain = configuredDomain;
    } else if (!isLocalHost && requestHost) {
        options.domain = requestHost;
    }

    return options;
};

export const setTokenCookie = (res: Response, token: string) => {
    res.cookie(config.jwt.cookie.name, token, buildCookieOptions(res));
};

export const clearTokenCookie = (res: Response) => {
    const options = buildCookieOptions(res);
    res.clearCookie(config.jwt.cookie.name, options);
};
