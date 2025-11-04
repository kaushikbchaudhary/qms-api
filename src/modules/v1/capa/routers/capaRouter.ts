import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { validateRequest } from '../../../../middleware/validateRequest';
import { CreateCapaSchema } from '../validators/capaSchema';
import { createCapa, getAvailableCapas, getCapaById } from '../controllers/capaController';

const router = Router();

router.get('/available', authenticate, getAvailableCapas);

router.get('/:capaId', authenticate, getCapaById);

router.post(
  '/',
  authenticate,
  validateRequest({ body: CreateCapaSchema }),
  createCapa,
);

export default router;
