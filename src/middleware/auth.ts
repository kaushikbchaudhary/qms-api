// src/middlewares/auth.middleware.ts
import { Request, Response, NextFunction } from 'express';
import { TokenExpiredError } from 'jsonwebtoken';
import config from '../utils/config';
import User from "../models/userModal";
import {createError} from "../utils/createError";
import { verifyAccessToken } from "../utils/jwt";
import { findSessionById, revokeExpiredSession, touchSession } from "../modules/v1/users/services/sessionService";
import { AppError } from "../utils/AppError";

export const authenticate = async (req: Request, _res: Response, next: NextFunction) => {
    try {
        console.log('Authenticating request...');
        let token;
        if (req.cookies?.[config.jwt.cookie.name]) {
            token = req.cookies[config.jwt.cookie.name];
        } else if (req.headers.authorization?.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }
        console.log('Token extracted:', token ? 'Yes' : 'No');
        if (!token) {
            throw createError('UNAUTHORIZED');
        }

        let decoded;
        try {
            decoded = verifyAccessToken(token);
            console.log('Token verified. Decoded payload:', decoded);
        } catch (error: any) {
            if (error instanceof TokenExpiredError) {
                return next(createError('TOKEN_EXPIRED'));
            }
            return next(createError('UNAUTHORIZED'));
        }

        const sessionId = (decoded as any)?.sessionId;
        console.log('Session ID from token:', sessionId);
        if (!sessionId) {
            throw createError('UNAUTHORIZED');
        }

        const session = await findSessionById(sessionId);
        console.log('Session found:', session ? 'Yes' : 'No');
        if (!session) {
            throw createError('UNAUTHORIZED');
        }

        if (session.expiresAt <= new Date()) {
            console.log('Session expired:', session.expiresAt);
            await revokeExpiredSession(sessionId);
            throw createError('TOKEN_EXPIRED');
        }
        console.log('Session is valid. Touching session to extend expiration.');

        await touchSession(sessionId);

        const user = await User.findById(decoded.id);
        console.log('User found:', user ? 'Yes' : 'No');
        if (!user) {
            throw createError('UNAUTHORIZED');
        }

        // @ts-ignore
        req.user = user;
        // @ts-ignore
        req.authSessionId = sessionId;
        // @ts-ignore
        req.tokenPayload = decoded;
        next();
    } catch (error) {
        console.error('Authentication error:', error);
        if (error instanceof AppError) {
            return next(error);
        }
        console.error('Unexpected error during authentication:', error);
        return next(createError('UNAUTHORIZED'));
    }
};
