import { Router } from 'express';
import * as complaintController from '../controllers/complaintController';
import {complaintAttachmentUpload, investigatorSignatureUpload} from '../../../../helpers/uploadFile';
import { validateRequest } from "../../../../middleware/validateRequest";
import { complaintAttachment } from '../validators';
import {authenticate} from "../../../../middleware/auth";
import {handleSignatureUpload} from "../controllers/complaintController";

const router = Router();

// create complaint
router.post('/',authenticate, complaintController.createComplaint);
router.post('/list',authenticate ,complaintController.listComplaint);
router.post('/complaint-attachment',authenticate ,complaintAttachmentUpload, complaintController.handleAttachmentUpload);
router.post('/investigator-signatures',authenticate ,investigatorSignatureUpload, complaintController.handleSignatureUpload);
router.post('/:id/investigation/assignments', authenticate, complaintController.assignInvestigationOfficers);
router.patch('/:id/investigation/assignments/read', authenticate, complaintController.markInvestigationAssignmentAsRead);
router.put('/:id', authenticate, complaintController.updateComplaintDetails);

// Delete file
router.delete('/delete-file', authenticate, validateRequest({ query: complaintAttachment.GetAttachmentSchema }), complaintController.deleteFile);
router.delete('/:id', authenticate, complaintController.deleteComplaint);

router.get('/complaint-attachment',authenticate ,validateRequest({ query: complaintAttachment.GetAttachmentSchema }), complaintController.getComplaintAttachment);

// signatures
router.get('/investigator-signatures', authenticate, validateRequest({ query: complaintAttachment.GetAttachmentSchema }), complaintController.getComplaintAttachment);

router.get('/export/excel', authenticate, complaintController.exportComplaintsExcel);
router.get('/:id/pdf', authenticate, complaintController.downloadComplaintReport);
router.get('/serial-stats', authenticate, complaintController.getSerialComplaintStats);
router.get('/stats', authenticate, complaintController.getComplaintStats);

// Get complaint by ID (with role-based filtering)
router.get('/:id', authenticate, complaintController.getComplaint);

// Update complaint status
router.put('/:id/status', authenticate, complaintController.StatusUpdateComplaint);

// Update investigation section
router.put('/:id/investigation', authenticate, complaintController.updateInvestigationSection);

router.put('/:id/risk-management', authenticate, complaintController.updateRiskManagementSection);

router.put('/:id/customer-communication', authenticate, complaintController.updateCustomerCommunicationSection);

router.put('/:id/closure', authenticate, complaintController.updateClosureSection);

router.put('/:id/received-info', authenticate, complaintController.updateReceivedInfoSection);

export default router;
