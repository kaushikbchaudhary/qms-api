import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { validateRequest } from '../../../../middleware/validateRequest';
import {
  createRequest,
  listRequests,
  getRequest,
  updateRequest,
  transitionStatus,
  uploadSignature,
  acknowledgePickup,
  getQueueHead,
  reopenRequest,
  storeIssueSignoff,
  exportRequestListPdf,
  deleteRequest,
} from '../controllers/deviceMaterialIssueController';
import {
  AcknowledgePickupSchema,
  CreateDeviceMaterialIssueSchema,
  ListDeviceMaterialIssueSchema,
  TransitionDeviceMaterialIssueSchema,
  UpdateDeviceMaterialIssueSchema,
  StoreIssueSchema,
} from '../validators';
import {
  deviceMaterialSignatureUpload,
} from '../../../../helpers/uploadFile';
import { attachPermissions, authorize } from '../../../../middleware/permissions';

const router = Router();

router.post(
  '/',
  authenticate,
  attachPermissions,
  validateRequest({ body: CreateDeviceMaterialIssueSchema }),
  createRequest,
);

router.post(
  '/list',
  authenticate,
  attachPermissions,
  validateRequest({ body: ListDeviceMaterialIssueSchema.partial() }),
  listRequests,
);

router.post(
  '/export/pdf',
  authenticate,
  attachPermissions,
  authorize('device_issue.export.pdf', { fallbackRoles: ['super-admin'] }),
  validateRequest({ body: ListDeviceMaterialIssueSchema.partial() }),
  exportRequestListPdf,
);

router.get('/queue/next', authenticate, attachPermissions, getQueueHead);

router.get('/:id', authenticate, attachPermissions, getRequest);

router.put(
  '/:id',
  authenticate,
  attachPermissions,
  validateRequest({ body: UpdateDeviceMaterialIssueSchema }),
  updateRequest,
);

router.delete('/:id', authenticate, attachPermissions, deleteRequest);

router.put(
  '/:id/status',
  authenticate,
  attachPermissions,
  validateRequest({ body: TransitionDeviceMaterialIssueSchema }),
  transitionStatus,
);

router.post(
  '/:id/store-issue',
  authenticate,
  attachPermissions,
  validateRequest({ body: StoreIssueSchema }),
  storeIssueSignoff,
);

router.post(
  '/signature/upload',
  authenticate,
  attachPermissions,
  deviceMaterialSignatureUpload,
  uploadSignature,
);

router.post(
  '/:id/signature',
  authenticate,
  attachPermissions,
  validateRequest({ body: AcknowledgePickupSchema }),
  acknowledgePickup,
);

router.post('/:id/reopen', authenticate, attachPermissions, authorize('device_issue.transition.under_review'), reopenRequest);

export default router;
