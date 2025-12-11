import { Router } from 'express';
import * as complaintController from '../controllers/complaintController';
import {complaintAttachmentUpload, investigatorSignatureUpload} from '../../../../helpers/uploadFile';
import { validateRequest } from "../../../../middleware/validateRequest";
import { complaintAttachment } from '../validators';
import {authenticate} from "../../../../middleware/auth";
import { attachPermissions, authorize } from '../../../../middleware/permissions';
import {handleSignatureUpload} from "../controllers/complaintController";

const router = Router();

// create complaint
router.post('/',authenticate, attachPermissions, complaintController.createComplaint);
router.post('/list',authenticate ,attachPermissions, complaintController.listComplaint);
router.post('/complaint-attachment',authenticate ,attachPermissions, complaintAttachmentUpload, complaintController.handleAttachmentUpload);
router.post('/investigator-signatures',authenticate ,attachPermissions, investigatorSignatureUpload, complaintController.handleSignatureUpload);
router.post(
  '/:id/investigation/assignments',
  authenticate,
  attachPermissions,
  authorize('complaint.assign.investigators', { fallbackRoles: ['qa', 'support', 'super-admin'] }),
  complaintController.assignInvestigationOfficers,
);
router.patch('/:id/investigation/assignments/read', authenticate, attachPermissions, complaintController.markInvestigationAssignmentAsRead);
router.put('/:id', authenticate, attachPermissions, complaintController.updateComplaintDetails);

// Delete file
router.delete('/delete-file', authenticate, attachPermissions, validateRequest({ query: complaintAttachment.GetAttachmentSchema }), complaintController.deleteFile);
router.delete('/:id', authenticate, attachPermissions, complaintController.deleteComplaint);

router.get('/complaint-attachment',authenticate ,attachPermissions, validateRequest({ query: complaintAttachment.GetAttachmentSchema }), complaintController.getComplaintAttachment);

// signatures
router.get('/investigator-signatures', authenticate, validateRequest({ query: complaintAttachment.GetAttachmentSchema }), complaintController.getComplaintAttachment);

router.get('/export/excel', authenticate, attachPermissions, complaintController.exportComplaintsExcel);
router.get('/:id/pdf', authenticate, attachPermissions, complaintController.downloadComplaintReport);
router.get('/serial-stats', authenticate, attachPermissions, complaintController.getSerialComplaintStats);
router.get('/stats', authenticate, attachPermissions, complaintController.getComplaintStats);

// Get complaint by ID (with role-based filtering)
router.get('/:id', authenticate, attachPermissions, complaintController.getComplaint);

// Update complaint status
router.put('/:id/status', authenticate, attachPermissions, complaintController.StatusUpdateComplaint);

// Update investigation section
router.put('/:id/investigation', authenticate, attachPermissions, complaintController.updateInvestigationSection);

router.put('/:id/risk-management', authenticate, attachPermissions, complaintController.updateRiskManagementSection);

router.put('/:id/customer-communication', authenticate, attachPermissions, complaintController.updateCustomerCommunicationSection);

router.put('/:id/closure', authenticate, attachPermissions, complaintController.updateClosureSection);

router.put('/:id/received-info', authenticate, attachPermissions, complaintController.updateReceivedInfoSection);

export default router;
