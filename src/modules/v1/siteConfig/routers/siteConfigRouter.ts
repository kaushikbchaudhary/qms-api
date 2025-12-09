import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { attachPermissions, authorize } from '../../../../middleware/permissions';
import { validateRequest } from '../../../../middleware/validateRequest';
import { UpdateSiteConfigBody } from '../validators/siteConfig';
import { getPublicConfig, getPrivateConfig, updateConfig } from '../controllers/siteConfigController';

const router = Router();

router.get('/public', getPublicConfig);

router.get('/', authenticate, attachPermissions, authorize('site_config.view_private', { fallbackRoles: ['super-admin'] }), getPrivateConfig);

router.patch(
    '/',
    authenticate,
    attachPermissions,
    authorize('site_config.update', { fallbackRoles: ['super-admin'] }),
    validateRequest({ body: UpdateSiteConfigBody }),
    updateConfig
);

export default router;
