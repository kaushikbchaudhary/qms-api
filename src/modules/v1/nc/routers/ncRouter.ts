import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { validateRequest } from '../../../../middleware/validateRequest';
import { CreateNcSchema } from '../validators/ncSchema';
import { createNc, listNc, streamNcPdf } from '../controllers/ncController';

const router = Router();

router.get('/', authenticate, listNc);

router.get('/:ncNumber/pdf', authenticate, streamNcPdf);

router.post('/', authenticate, validateRequest({ body: CreateNcSchema }), createNc);

export default router;
