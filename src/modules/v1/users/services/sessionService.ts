import bcrypt from 'bcrypt';
import Session, { SessionDocument } from '../../../../models/sessionModel';
import config from '../../../../utils/config';

const SALT_ROUNDS = 10;

export type SessionContext = {
    deviceName?: string;
    ipAddress?: string;
    userAgent?: string;
};

export const createSession = async ({
    userId,
    refreshToken,
    context,
}: {
    userId: string;
    refreshToken: string;
    context: SessionContext;
}): Promise<SessionDocument> => {
    const refreshTokenHash = await bcrypt.hash(refreshToken, SALT_ROUNDS);
    const expiresAt = new Date(Date.now() + config.jwt.refreshTokenTtlMs);
    const now = new Date();

    return Session.create({
        userId,
        refreshTokenHash,
        deviceName: context.deviceName || 'Unknown device',
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        createdAt: now,
        lastUsedAt: now,
        expiresAt,
    });
};

export const verifyRefreshToken = async (
    session: SessionDocument,
    providedToken: string
): Promise<boolean> => {
    return bcrypt.compare(providedToken, session.refreshTokenHash);
};

export const deleteSessionById = async (sessionId: string) => {
    await Session.deleteOne({ _id: sessionId });
};

export const deleteUserSessions = async (userId: string, options?: { excludeSessionId?: string }) => {
    const filter: Record<string, any> = { userId };
    if (options?.excludeSessionId) {
        filter._id = { $ne: options.excludeSessionId };
    }
    await Session.deleteMany(filter);
};

export const findSessionById = async (sessionId: string) => {
    return Session.findById(sessionId);
};

export const listActiveSessions = async (userId: string) => {
    return Session.find({
        userId,
        expiresAt: { $gt: new Date() },
    })
        .sort({ lastUsedAt: -1 })
        .lean();
};

export const touchSession = async (sessionId: string) => {
    await Session.updateOne(
        { _id: sessionId, expiresAt: { $gt: new Date() } },
        { $set: { lastUsedAt: new Date() } }
    );
};

export const revokeExpiredSession = async (sessionId: string) => {
    await Session.deleteOne({
        _id: sessionId,
        expiresAt: { $lte: new Date() },
    });
};
