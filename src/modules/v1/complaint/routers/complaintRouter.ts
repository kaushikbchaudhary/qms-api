import { Router } from 'express';
import * as complaintController from '../controllers/complaintController';

const router = Router();

router.post('/create', complaintController.createComplaint);
router.put('/update/:id', complaintController.updateComplaint);
router.get('/list', complaintController.getComplaints);

export default router;
