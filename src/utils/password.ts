import crypto from 'crypto';

const SALT_LENGTH = 16;
const KEY_LENGTH = 64;
const ALGORITHM = 'sha512';

export function hashPassword(password: string): string {
    if (typeof password !== 'string' || password.length === 0) {
        throw new Error('Password must be a non-empty string');
    }
    const salt = crypto.randomBytes(SALT_LENGTH).toString('hex');
    const derivedKey = crypto.pbkdf2Sync(password, salt, 100000, KEY_LENGTH, ALGORITHM).toString('hex');
    return `${salt}:${derivedKey}`;
}

export function verifyPassword(password: string, hashedPassword: string | null | undefined): boolean {
    if (!hashedPassword) return false;
    const [salt, storedKey] = hashedPassword.split(':');
    if (!salt || !storedKey) {
        return false;
    }
    const derivedKey = crypto.pbkdf2Sync(password, salt, 100000, KEY_LENGTH, ALGORITHM).toString('hex');
    const storedBuffer = Buffer.from(storedKey, 'hex');
    const derivedBuffer = Buffer.from(derivedKey, 'hex');
    if (storedBuffer.length !== derivedBuffer.length) {
        return false;
    }
    return crypto.timingSafeEqual(storedBuffer, derivedBuffer);
}
