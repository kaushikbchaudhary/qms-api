import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { attachPermissions, authorize } from '../../../../middleware/permissions';
import {
  createPermission,
  exportPermissions,
  getMatrix,
  importPermissions,
  updateRolePermissions,
} from '../controllers/permissionController';

const router = Router();

const guard = [authenticate, attachPermissions, authorize('site_config.update', { fallbackRoles: ['super-admin'] })];

router.get('/matrix', guard, getMatrix);
router.get('/export', guard, exportPermissions);
router.post('/import', guard, importPermissions);
router.post('/', guard, createPermission);
router.post('/assign', guard, updateRolePermissions);

export default router;
