import { Router } from 'express';
import * as complaintController from '../controllers/complaintController';

const router = Router();

router.post('/', complaintController.createComplaint);
// router.put('/:id', complaintController.updateComplaint);
// router.get('/list', complaintController.getComplaints);

export default router;
