import { Router } from 'express';
import * as complaintController from '../controllers/complaintController';
import { complaintAttachmentUpload } from '../../../../helpers/uploadFile';
import { validateRequest } from "../../../../middleware/validateRequest";
import { complaintAttachment } from '../validators';
import {authenticate} from "../../../../middleware/auth";

const router = Router();

router.post('/',authenticate, complaintController.createComplaint);
router.post('/list',authenticate ,complaintController.listComplaint);
router.post('/complaint-attachment',authenticate ,complaintAttachmentUpload, complaintController.handleAttachmentUpload);
router.get('/complaint-attachment',authenticate ,validateRequest({ query: complaintAttachment.GetAttachmentSchema }), complaintController.getComplaintAttachment);


export default router;
