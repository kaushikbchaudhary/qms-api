import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { validateRequest } from '../../../../middleware/validateRequest';
import { UpdateSiteConfigBody } from '../validators/siteConfig';
import { getPublicConfig, getPrivateConfig, updateConfig } from '../controllers/siteConfigController';

const router = Router();

router.get('/public', getPublicConfig);

router.get('/', authenticate, getPrivateConfig);

router.patch(
    '/',
    authenticate,
    validateRequest({ body: UpdateSiteConfigBody }),
    updateConfig
);

export default router;
