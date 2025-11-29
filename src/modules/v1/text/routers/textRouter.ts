import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { correctText } from '../controllers/textController';

const router = Router();

router.post('/correct', authenticate, correctText);

export default router;
