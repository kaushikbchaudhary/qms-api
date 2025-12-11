import PermissionModel from '../../../../models/permissionModel';
import RolePermissionModel from '../../../../models/rolePermissionModel';
import { ensurePermissionsSeeded, loadRolePermissionMap, resetRolePermissionCache } from '../../../../utils/permissionRegistry';
import fs from 'fs';
import path from 'path';

type RolePermissionMap = Record<string, string[]>;
type PermissionListItem = { key: string; description?: string };

const isComplaintPermission = (key: string) => key?.startsWith('complaint.');

const filterPermissionsList = (list: PermissionListItem[]) =>
  list.filter((item) => isComplaintPermission(item.key));

const filterRolePermissionMap = (map: RolePermissionMap): RolePermissionMap => {
  const next: RolePermissionMap = {};
  Object.entries(map || {}).forEach(([role, keys]) => {
    const filtered = (keys || []).filter((key) => isComplaintPermission(key));
    next[role] = filtered;
  });
  return next;
};

const resolveDataFile = (filename: string) => {
  const candidates = [
    path.resolve(process.cwd(), filename),
    path.resolve(process.cwd(), '..', filename),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
};

const loadPermissionCatalog = async () => {
  await ensurePermissionsSeeded();
  const permissions = await PermissionModel.find({ active: true })
    .select('key description')
    .sort({ key: 1 })
    .lean<PermissionListItem[]>();
  return filterPermissionsList(permissions);
};

export const getPermissionMatrix = async () => {
  const [permissions, roleMap] = await Promise.all([
    loadPermissionCatalog(),
    loadRolePermissionMap(),
  ]);
  return { permissions, role_permissions_map: filterRolePermissionMap(roleMap) };
};

export const addPermission = async (key: string, description?: string) => {
  if (!key) return;
  await PermissionModel.updateOne(
    { key },
    { $setOnInsert: { key, description: description ?? '' } },
    { upsert: true },
  );
  resetRolePermissionCache();
};

export const updateRoleAssignments = async (role: string, permissionKeys: string[]) => {
  if (!role) return;
  await ensurePermissionsSeeded();

  // Normalize and dedupe incoming keys
  const uniqueKeys = Array.from(
    new Set((permissionKeys || []).filter((key) => Boolean(key) && isComplaintPermission(key))),
  );

  // Ensure all keys exist in Permission collection so they are not dropped
  for (const key of uniqueKeys) {
    if (!key) continue;
    await PermissionModel.updateOne(
      { key },
      { $setOnInsert: { key, description: '' } },
      { upsert: true },
    );
  }

  const permissions = await PermissionModel.find({ key: { $in: uniqueKeys } })
    .select('_id key')
    .lean();
  const idsByKey = new Map<string, any>();
  permissions.forEach((perm: any) => idsByKey.set(perm.key, perm._id));

  const desiredIds = uniqueKeys
    .map((key) => idsByKey.get(key))
    .filter(Boolean)
    .map((id) => id.toString());

  const current = await RolePermissionModel.find({ role }).select('_id permission').lean();
  const currentIds = current.map((entry: any) => String(entry.permission));

  const toAdd = desiredIds.filter((id) => !currentIds.includes(id));
  const toRemove = currentIds.filter((id) => !desiredIds.includes(id));

  const bulkOps: any[] = [];
  toAdd.forEach((permissionId) => {
    bulkOps.push({
      updateOne: {
        filter: { role, permission: permissionId },
        update: { $setOnInsert: { role, permission: permissionId } },
        upsert: true,
      },
    });
  });

  if (toRemove.length) {
    bulkOps.push({
      deleteMany: {
        filter: { role, permission: { $in: toRemove } },
      },
    });
  }

  if (bulkOps.length) {
    await RolePermissionModel.bulkWrite(bulkOps);
  }
  resetRolePermissionCache();
};

export const importRolePermissionMap = async (map: RolePermissionMap) => {
  const entries = Object.entries(filterRolePermissionMap(map || {}));
  for (const [role, keys] of entries) {
    await updateRoleAssignments(role, keys);
  }
  resetRolePermissionCache();
};

export const exportRolePermissionMap = async (): Promise<RolePermissionMap> => {
  const map = await loadRolePermissionMap();
  return filterRolePermissionMap(map);
};

export const loadSeedPayload = () => {
  const file = resolveDataFile('role_permissions_map.json');
  if (!file) return null;
  try {
    const data = fs.readFileSync(file, 'utf8');
    return JSON.parse(data) as RolePermissionMap;
  } catch (error) {
    return null;
  }
};
