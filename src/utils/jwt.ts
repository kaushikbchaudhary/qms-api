import crypto from 'crypto';
import jwt, { SignOptions, Secret } from 'jsonwebtoken';
import config from './config';

type AccessTokenPayload = {
    id: string;
    role: string[];
    sessionId: string;
};

export const generateAccessToken = (payload: AccessTokenPayload) => {
    const signOptions: SignOptions = {
        expiresIn: config.jwt.accessExpiresIn as SignOptions['expiresIn'],
        algorithm: 'HS256',
    };
    return jwt.sign(payload, config.jwt.secret as Secret, signOptions);
};

export const verifyAccessToken = (token: string) => {
    return jwt.verify(token, config.jwt.secret as Secret) as AccessTokenPayload & { exp?: number; iat?: number };
};

export const generateRefreshToken = () => {
    return crypto.randomBytes(64).toString('hex');
};
