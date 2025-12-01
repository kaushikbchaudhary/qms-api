import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { suggestContext } from '../controllers/contextController';

const router = Router();

router.post('/suggest', authenticate, suggestContext);

export default router;
