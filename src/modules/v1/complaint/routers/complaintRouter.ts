import { Router } from 'express';
import * as complaintController from '../controllers/complaintController';

const router = Router();

router.post('/', complaintController.createComplaint);
router.post('/list', complaintController.listComplaint);

export default router;
