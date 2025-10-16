import { Router } from 'express';
import { authenticate } from '../../../../middleware/auth';
import { validateRequest } from '../../../../middleware/validateRequest';
import {
  createRequest,
  listRequests,
  getRequest,
  updateRequest,
  transitionStatus,
  handleAttachmentUpload,
  deleteAttachment,
  getAttachment,
  uploadSignature,
  acknowledgePickup,
  getQueueHead,
  reopenRequest,
  downloadPdf,
  storeIssueSignoff,
} from '../controllers/deviceMaterialIssueController';
import {
  AcknowledgePickupSchema,
  AttachmentQuerySchema,
  CreateDeviceMaterialIssueSchema,
  ListDeviceMaterialIssueSchema,
  TransitionDeviceMaterialIssueSchema,
  UpdateDeviceMaterialIssueSchema,
  StoreIssueSchema,
} from '../validators';
import {
  deviceMaterialAttachmentUpload,
  deviceMaterialSignatureUpload,
} from '../../../../helpers/uploadFile';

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

router.get('/queue/next', authenticate, getQueueHead);

router.get('/:id', authenticate, getRequest);
router.get('/:id/pdf', authenticate, downloadPdf);

router.put(
  '/:id',
  authenticate,
  validateRequest({ body: UpdateDeviceMaterialIssueSchema }),
  updateRequest,
);

router.put(
  '/:id/status',
  authenticate,
  validateRequest({ body: TransitionDeviceMaterialIssueSchema }),
  transitionStatus,
);

router.post(
  '/:id/attachments',
  authenticate,
  deviceMaterialAttachmentUpload,
  handleAttachmentUpload,
);

router.delete(
  '/:id/attachments',
  authenticate,
  validateRequest({ query: AttachmentQuerySchema }),
  deleteAttachment,
);

router.post(
  '/:id/store-issue',
  authenticate,
  validateRequest({ body: StoreIssueSchema }),
  storeIssueSignoff,
);

router.get(
  '/attachments',
  authenticate,
  validateRequest({ query: AttachmentQuerySchema }),
  getAttachment,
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

router.post('/:id/reopen', authenticate, reopenRequest);

export default router;
