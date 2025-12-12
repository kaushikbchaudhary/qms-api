import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { validateRequest } from '../../../../middleware/validateRequest';
import { asyncHandler } from '../../../../utils/asyncHandler';
import {
  createConfig,
  getConfig,
  listConfigs,
  removeConfig,
  updateConfig,
} from '../controllers/mrnConfigController';
import {
  CreateMrnConfigBody,
  MrnTypeParams,
  UpdateMrnConfigBody,
} from '../validators/mrnConfig';

const router = Router();

router.get('/', authenticate, asyncHandler(listConfigs));
router.get(
  '/:mrnType',
  authenticate,
  validateRequest({ params: MrnTypeParams }),
  asyncHandler(getConfig),
);
router.post(
  '/',
  authenticate,
  validateRequest({ body: CreateMrnConfigBody }),
  asyncHandler(createConfig),
);
router.put(
  '/:mrnType',
  authenticate,
  validateRequest({ params: MrnTypeParams, body: UpdateMrnConfigBody }),
  asyncHandler(updateConfig),
);
router.delete(
  '/:mrnType',
  authenticate,
  validateRequest({ params: MrnTypeParams }),
  asyncHandler(removeConfig),
);

export default router;
