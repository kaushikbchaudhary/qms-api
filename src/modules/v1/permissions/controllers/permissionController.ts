import { Request, Response } from 'express';
import { successResponse } from '../../../../utils/httpResponse';
import {
  addPermission,
  exportRolePermissionMap,
  getPermissionMatrix,
  importRolePermissionMap,
  updateRoleAssignments,
} from '../services/permissionService';
import { createError } from '../../../../utils/createError';

export const getMatrix = async (_req: Request, res: Response) => {
  const data = await getPermissionMatrix();
  successResponse(res, 'Permission matrix fetched successfully.', data);
};

export const updateRolePermissions = async (req: Request, res: Response) => {
  const { role, permissions } = req.body as { role?: string; permissions?: string[] };
  if (!role || !Array.isArray(permissions)) {
    throw createError('INVALID_INPUT', 'role and permissions[] are required');
  }
  await updateRoleAssignments(role, permissions);
  successResponse(res, 'Role permissions updated.', { role, permissions });
};

export const createPermission = async (req: Request, res: Response) => {
  const { key, description } = req.body as { key?: string; description?: string };
  if (!key) {
    throw createError('INVALID_INPUT', 'Permission key is required.');
  }
  await addPermission(key, description);
  successResponse(res, 'Permission created.', { key, description });
};

export const importPermissions = async (req: Request, res: Response) => {
  const { role_permissions_map } = req.body as { role_permissions_map?: Record<string, string[]> };
  if (!role_permissions_map) {
    throw createError('INVALID_INPUT', 'role_permissions_map is required.');
  }
  await importRolePermissionMap(role_permissions_map);
  successResponse(res, 'Permissions imported.', { count: Object.keys(role_permissions_map).length });
};

export const exportPermissions = async (_req: Request, res: Response) => {
  const payload = await exportRolePermissionMap();
  successResponse(res, 'Permissions exported.', { role_permissions_map: payload });
};
