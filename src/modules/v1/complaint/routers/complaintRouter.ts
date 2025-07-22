import { Router } from 'express';
import * as complaintController from '../controllers/complaintController';
import { complaintAttachmentUpload } from '../../../../helpers/uploadFile';
import { validateRequest } from "../../../../middleware/validateRequest";
import { complaintAttachment } from '../validators';

const router = Router();

router.post('/', complaintController.createComplaint);
router.post('/list', complaintController.listComplaint);
router.post('/complaint-attachment', complaintAttachmentUpload, complaintController.handleAttachmentUpload);

router.get('/complaint-attachment', validateRequest({ query: complaintAttachment.GetAttachmentSchema }), complaintController.getComplaintAttachment);


export default router;
