import { Request } from 'express';
import { createError } from './createError';

export const userPermissionsFromRequest = (req: Request): string[] =>
  ((req as any)?.userPermissions as string[]) ?? [];

export const userRolesFromRequest = (req: Request): string[] => {
  const raw = (req as any)?.user?.role;
  if (Array.isArray(raw)) return raw.filter(Boolean);
  return raw ? [raw] : [];
};

export const hasPermission = (req: Request, key: string): boolean =>
  userPermissionsFromRequest(req).includes(key);

export const requirePermission = (
  req: Request,
  key: string,
  options?: { legacyCheck?: () => boolean },
) => {
  const allowed =
    hasPermission(req, key) || (typeof options?.legacyCheck === 'function' && options.legacyCheck());
    console.log(`Permission check for key "${key}":`, allowed ? 'ALLOWED' : 'DENIED');

  if (!allowed) {
    throw createError('UNAUTHORIZED');
  }
};
