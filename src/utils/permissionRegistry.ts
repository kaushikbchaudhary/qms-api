import fs from 'fs';
import path from 'path';
import PermissionModel from '../models/permissionModel';
import RolePermissionModel from '../models/rolePermissionModel';

type PermissionMap = Record<string, string[]>;

const ROLE_PERMISSION_CACHE_TTL_MS = 5 * 60 * 1000;

let cachedRolePermissions: PermissionMap | null = null;
let cachedLoadedAt = 0;

const resolveDataFile = (filename: string) => {
  const candidates = [
    path.resolve(process.cwd(), filename),
    path.resolve(process.cwd(), '..', filename),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
};

const loadJsonFile = <T>(filename: string): T | null => {
  const resolved = resolveDataFile(filename);
  if (!resolved) return null;
  try {
    const contents = fs.readFileSync(resolved, 'utf8');
    return JSON.parse(contents) as T;
  } catch (error) {
    console.error(`Failed to read ${filename}:`, error);
    return null;
  }
};

const loadFallbackRoleMap = (): PermissionMap => {
  const map = loadJsonFile<PermissionMap>('role_permissions_map.json');
  return map ?? {};
};

const loadFallbackPermissionCatalog = () => {
  const catalog = loadJsonFile<{ permissions: { key: string; description?: string }[] }>(
    'permissions.json',
  );
  return catalog?.permissions ?? [];
};

const buildRolePermissionCacheFromDb = async (): Promise<PermissionMap | null> => {
  try {
    const rolePermissions = await RolePermissionModel.aggregate([
      {
        $lookup: {
          from: 'permissions',
          localField: 'permission',
          foreignField: '_id',
          as: 'permissionDoc',
        },
      },
      { $unwind: '$permissionDoc' },
      {
        $group: {
          _id: '$role',
          keys: { $addToSet: '$permissionDoc.key' },
        },
      },
    ]);

    const map: PermissionMap = {};
    rolePermissions.forEach((entry: any) => {
      map[entry._id] = entry.keys ?? [];
    });
    return map;
  } catch (error) {
    console.error('Failed to load role permissions from DB, falling back to JSON:', error);
    return null;
  }
};

const shouldUseCache = () => cachedRolePermissions && Date.now() - cachedLoadedAt < ROLE_PERMISSION_CACHE_TTL_MS;

export const loadRolePermissionMap = async (): Promise<PermissionMap> => {
  if (shouldUseCache()) {
    return cachedRolePermissions as PermissionMap;
  }

  const fromDb = await buildRolePermissionCacheFromDb();
  cachedRolePermissions = fromDb ?? loadFallbackRoleMap();
  cachedLoadedAt = Date.now();
  return cachedRolePermissions;
};

export const getPermissionsForRoles = async (roles: string[] = []): Promise<string[]> => {
  const normalized = (roles || []).filter(Boolean);
  if (!normalized.length) return [];
  const map = await loadRolePermissionMap();
  const keys = new Set<string>();
  normalized.forEach((role) => {
    (map?.[role] ?? []).forEach((key) => keys.add(key));
  });
  return Array.from(keys);
};

export const ensurePermissionsSeeded = async () => {
  const fallbackCatalog = loadFallbackPermissionCatalog();
  if (!fallbackCatalog.length) return;

  for (const item of fallbackCatalog) {
    if (!item?.key) continue;
    await PermissionModel.updateOne(
      { key: item.key },
      { $setOnInsert: { key: item.key, description: item.description ?? '' } },
      { upsert: true },
    );
  }
};

export const resetRolePermissionCache = () => {
  cachedRolePermissions = null;
  cachedLoadedAt = 0;
};
