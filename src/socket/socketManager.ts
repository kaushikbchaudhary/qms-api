import { Server as HttpServer } from 'http';
import { Server as HttpsServer } from 'https';
import { Server as IOServer, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';

import config from '../utils/config';
import User from '../models/userModal';
import SiteConfigModel, { SITE_CONFIG_ID } from '../models/siteConfigModel';

type AnyServer = HttpServer | HttpsServer;

interface SocketUserData {
    id: string;
    role: string[];
    name: string;
    email?: string;
}

let io: IOServer | null = null;
let socketServiceEnabled = false;

const COOKIE_NAME = config.jwt.cookie.name;

const parseCookies = (cookieHeader?: string): Record<string, string> => {
    if (!cookieHeader) return {};

    return cookieHeader.split(';').reduce<Record<string, string>>((acc, part) => {
        const [rawKey, ...rawValue] = part.trim().split('=');
        if (!rawKey) {
            return acc;
        }
        const key = decodeURIComponent(rawKey);
        const value = decodeURIComponent(rawValue.join('='));
        acc[key] = value;
        return acc;
    }, {});
};

const extractToken = (socket: Socket): string | null => {
    const authToken = socket.handshake.auth?.token;
    if (typeof authToken === 'string' && authToken.length > 0) {
        return authToken;
    }

    const headerToken = socket.handshake.headers?.authorization;
    if (typeof headerToken === 'string' && headerToken.startsWith('Bearer ')) {
        return headerToken.slice(7);
    }

    const cookies = parseCookies(socket.handshake.headers?.cookie);
    const cookieToken = cookies[COOKIE_NAME];
    if (cookieToken) {
        return cookieToken;
    }

    return null;
};

const authenticateSocket = async (socket: Socket, next: (err?: Error) => void) => {
    try {
        const token = extractToken(socket);
        if (!token) {
            return next(new Error('UNAUTHORIZED'));
        }

        const decoded = jwt.verify(token, config.jwt.secret) as { id?: string; role?: string[] };
        if (!decoded?.id) {
            return next(new Error('UNAUTHORIZED'));
        }

        const userDoc = await User.findById(decoded.id)
            .select('firstName lastName emailId role')
            .lean();

        if (!userDoc) {
            return next(new Error('UNAUTHORIZED'));
        }

        const nameParts = [userDoc.firstName, userDoc.lastName].filter(Boolean);
        const fallbackName = userDoc.emailId || userDoc.firstName || userDoc.lastName;
        const resolvedName = (nameParts.length ? nameParts.join(' ') : fallbackName) || 'User';
        const resolvedEmail = userDoc.emailId || undefined;

        const socketUser: SocketUserData = {
            id: userDoc._id.toString(),
            role: Array.isArray(userDoc.role) ? userDoc.role : [],
            name: resolvedName,
            email: resolvedEmail,
        };

        socket.data.user = socketUser;
        next();
    } catch (error) {
        next(new Error('UNAUTHORIZED'));
    }
};

const registerDefaultRooms = (socket: Socket) => {
    const user: SocketUserData | undefined = socket.data.user as SocketUserData | undefined;
    if (!user) return;

    socket.join(`user:${user.id}`);
    socket.join('complaints');
    socket.join('device-material-issues');

    if (Array.isArray(user.role)) {
        user.role.forEach((role) => {
            if (role) {
                socket.join(`role:${role}`);
            }
        });
    }
};

export const initSocket = (server: AnyServer) => {
    io = new IOServer(server, {
        cors: {
            origin: config.app.allowOring,
            credentials: true,
        },
    });

    io.use(authenticateSocket);

    io.on('connection', (socket: Socket) => {
        registerDefaultRooms(socket);
        socket.emit('socket:ready', { enabled: socketServiceEnabled });
    });

    return io;
};

export const shutdownSocket = async () => {
    if (!io) return;
    await io.close();
    io = null;
};

export const setSocketServiceEnabled = (enabled: boolean) => {
    socketServiceEnabled = enabled;
    if (!socketServiceEnabled && io) {
        io.emit('socket:disabled');
    }
};

export const isSocketServiceEnabled = () => socketServiceEnabled;

export const emitToRoom = (room: string, event: string, payload: unknown) => {
    if (!io || !socketServiceEnabled) return;
    io.to(room).emit(event, payload);
};

export const emitToUser = (userId: string, event: string, payload: unknown) => {
    emitToRoom(`user:${userId}`, event, payload);
};

export const emitComplaintEvent = (event: string, payload: unknown) => {
    emitToRoom('complaints', event, payload);
};

export const emitDeviceMaterialIssueEvent = (event: string, payload: unknown) => {
    emitToRoom('device-material-issues', event, payload);
};

export const emitNotificationEvent = (userId: string, payload: unknown) => {
    emitToUser(userId, 'notification:new', payload);
};

export const syncSocketServiceState = async () => {
    try {
        const configDoc = await SiteConfigModel.findById(SITE_CONFIG_ID)
            .select('socketServiceEnabled')
            .lean();

        socketServiceEnabled = Boolean(configDoc?.socketServiceEnabled);
    } catch (error) {
        console.error('Failed to synchronize socket service state:', error);
        socketServiceEnabled = false;
    }
};

export const getSocketInstance = () => io;
