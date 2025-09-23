import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { getNotifications, markNotificationAsRead, markAllAsRead } from '../controllers/notificationController';

const router = Router();

router.get('/', authenticate, getNotifications);
router.patch('/:id/read', authenticate, markNotificationAsRead);
router.patch('/read/all', authenticate, markAllAsRead);

export default router;
