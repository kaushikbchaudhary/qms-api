import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { validateRequest } from '../../../../middleware/validateRequest';
import {
  DeviceLifecycleLookupSchema,
  DeviceLifecycleExportSchema,
} from '../validators/deviceLifecycleValidators';
import {
  lookupLifecycle,
  exportLifecyclePdf,
} from '../controllers/deviceLifecycleController';

const router = Router();

router.post(
  '/lookup',
  authenticate,
  validateRequest({ body: DeviceLifecycleLookupSchema }),
  lookupLifecycle,
);

router.post(
  '/export/pdf',
  authenticate,
  validateRequest({ body: DeviceLifecycleExportSchema }),
  exportLifecyclePdf,
);

export default router;
