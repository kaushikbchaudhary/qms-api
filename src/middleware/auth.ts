// src/middlewares/auth.middleware.ts
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import config from '../utils/config';
import User from "../models/userModal";
import {createError} from "../utils/createError";

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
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

        const decoded = jwt.verify(token, config.jwt.secret) as { id: string };

        const user = await User.findById(decoded.id);
        if (!user) {
            throw createError('UNAUTHORIZED');
        }

        // @ts-ignore
        req.user = user;
        next();
    } catch (error) {
        return res.status(401).json({
            status: 'error',
            message: 'Invalid or expired token'
        });
    }
};
