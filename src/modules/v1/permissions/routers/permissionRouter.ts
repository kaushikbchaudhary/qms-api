import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import {
  createPermission,
  exportPermissions,
  getMatrix,
  importPermissions,
  updateRolePermissions,
} from '../controllers/permissionController';
import { role } from '../../../../constants/common';
import { createError } from '../../../../utils/createError';

const router = Router();

const ensureSuperAdmin = (req: any, _res: any, next: any) => {
  const roles = Array.isArray(req?.user?.role) ? req.user.role : req?.user?.role ? [req.user.role] : [];
  if (roles.includes(role.super_admin)) {
    return next();
  }
  return next(createError('UNAUTHORIZED'));
};

const guard = [authenticate, ensureSuperAdmin];

router.get('/matrix', guard, getMatrix);
router.get('/export', guard, exportPermissions);
router.post('/import', guard, importPermissions);
router.post('/', guard, createPermission);
router.post('/assign', guard, updateRolePermissions);

export default router;
