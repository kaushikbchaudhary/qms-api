import { NextFunction, Request, Response } from 'express';
import { createError } from '../utils/createError';
import { getPermissionsForRoles } from '../utils/permissionRegistry';

export const attachPermissions = async (req: Request, _res: Response, next: NextFunction) => {
  try {
    const rawRoles = Array.isArray((req as any)?.user?.role)
      ? (req as any).user.role
      : (req as any)?.user?.role
      ? [(req as any).user.role]
      : [];
    const roles = rawRoles.filter(Boolean);
    console.log('Attaching permissions for roles:', roles);
    const permissions = await getPermissionsForRoles(roles);
    console.log('Permissions attached:', permissions);
    (req as any).userPermissions = permissions;
    next();
  } catch (error) {
    next(error);
  }
};

export const authorize =
  (
    permissionKey: string,
    options?: {
      fallbackRoles?: string[];
      legacyCheck?: (req: Request) => boolean;
    },
  ) =>
  (req: Request, _res: Response, next: NextFunction) => {
    const permissions: string[] = (req as any)?.userPermissions ?? [];
    const userRoles: string[] = Array.isArray((req as any)?.user?.role)
      ? (req as any).user.role
      : (req as any)?.user?.role
      ? [(req as any).user.role]
      : [];

    const hasPermission = permissions.includes(permissionKey);
    const hasFallbackRole =
      options?.fallbackRoles?.some((role) => userRoles.includes(role)) ?? false;
    const passesLegacy = typeof options?.legacyCheck === 'function' ? options.legacyCheck(req) : false;

    if (hasPermission || hasFallbackRole || passesLegacy) {
      return next();
    }

    return next(createError('UNAUTHORIZED'));
  };
