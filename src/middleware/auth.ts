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
        let token;
        if (req.cookies?.[config.jwt.cookie.name]) {
            token = req.cookies[config.jwt.cookie.name];
        } else if (req.headers.authorization?.startsWith('Bearer')) {
            token = req.headers.authorization.split(' ')[1];
        }
        if (!token) {
            throw createError('UNAUTHORIZED');
        }

        let decoded;
        try {
            decoded = verifyAccessToken(token);
        } catch (error: any) {
            if (error instanceof TokenExpiredError) {
                return next(createError('TOKEN_EXPIRED'));
            }
            return next(createError('UNAUTHORIZED'));
        }

        const sessionId = (decoded as any)?.sessionId;
        if (!sessionId) {
            throw createError('UNAUTHORIZED');
        }

        const session = await findSessionById(sessionId);
        if (!session) {
            throw createError('UNAUTHORIZED');
        }

        if (session.expiresAt <= new Date()) {
            await revokeExpiredSession(sessionId);
            throw createError('TOKEN_EXPIRED');
        }

        await touchSession(sessionId);

        const user = await User.findById(decoded.id);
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
        if (error instanceof AppError) {
            return next(error);
        }
        return next(createError('UNAUTHORIZED'));
    }
};
