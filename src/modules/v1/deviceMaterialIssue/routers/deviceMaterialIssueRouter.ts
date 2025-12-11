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
import { authorize } from '../../../../middleware/permissions';

const router = Router();

router.post(
  '/',
  authenticate,
  validateRequest({ body: CreateDeviceMaterialIssueSchema }),
  createRequest,
);

router.post(
  '/list',
  authenticate,
  validateRequest({ body: ListDeviceMaterialIssueSchema.partial() }),
  listRequests,
);

router.post(
  '/export/pdf',
  authenticate,
  validateRequest({ body: ListDeviceMaterialIssueSchema.partial() }),
  exportRequestListPdf,
);

router.get('/queue/next', authenticate, getQueueHead);

router.get('/:id', authenticate, getRequest);

router.put(
  '/:id',
  authenticate,
  validateRequest({ body: UpdateDeviceMaterialIssueSchema }),
  updateRequest,
);

router.delete('/:id', authenticate, deleteRequest);

router.put(
  '/:id/status',
  authenticate,
  validateRequest({ body: TransitionDeviceMaterialIssueSchema }),
  transitionStatus,
);

router.post(
  '/:id/store-issue',
  authenticate,
  validateRequest({ body: StoreIssueSchema }),
  storeIssueSignoff,
);

router.post(
  '/signature/upload',
  authenticate,
  deviceMaterialSignatureUpload,
  uploadSignature,
);

router.post(
  '/:id/signature',
  authenticate,
  validateRequest({ body: AcknowledgePickupSchema }),
  acknowledgePickup,
);

router.post('/:id/reopen', authenticate, authorize('device_issue.transition.under_review'), reopenRequest);

export default router;
