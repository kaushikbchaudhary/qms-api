import { Router } from 'express';

import { authenticate } from '../../../../middleware/auth';
import {
  deletePushSubscription,
  getPublicPushKey,
  registerPushSubscription,
} from '../controllers/pushSubscriptionController';

const router = Router();

router.get('/public-key', authenticate, getPublicPushKey);
router.post('/', authenticate, registerPushSubscription);
router.delete('/', authenticate, deletePushSubscription);

export default router;
