import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { validateRequest } from '../../../../middleware/validateRequest';
import { CreateCapaSchema } from '../validators/capaSchema';
import { createCapa, getAvailableCapas, getCapaById, listCapaRecords, streamCapaPdf } from '../controllers/capaController';

const router = Router();

router.get('/', authenticate, listCapaRecords);

router.get('/available', authenticate, getAvailableCapas);

router.get('/:capaId/pdf', authenticate, streamCapaPdf);

router.get('/:capaId', authenticate, getCapaById);

router.post(
  '/',
  authenticate,
  validateRequest({ body: CreateCapaSchema }),
  createCapa,
);

export default router;
