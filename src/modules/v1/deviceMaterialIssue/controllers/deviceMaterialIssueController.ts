import fs from 'fs';
import path from 'path';
import { Request, Response } from 'express';
import {
  createDeviceMaterialIssue,
  listDeviceMaterialIssues,
  getDeviceMaterialIssueById,
  updateDeviceMaterialIssue,
  transitionDeviceMaterialIssueStatus,
  addAttachment,
  removeAttachment,
  recordRecipientSignature,
  getNextReadyForPickup,
  prepareDeviceMaterialIssueForPickup,
} from '../services/deviceMaterialIssueService';
import { successResponse } from '../../../../utils/httpResponse';
import { createError } from '../../../../utils/createError';
import { getPublicFilePath } from '../../../../utils/common';
import { DeviceMaterialIssueStatus } from '../../../../constants/deviceMaterialIssue';
import { downloadDeviceMaterialIssuePdf } from '../services/pdfDownload';

export const createRequest = async (req: any, res: Response) => {
  const { autoSubmit, ...payload } = req.body ?? {};
  const request = await createDeviceMaterialIssue({
    payload,
    user: req.user,
    autoSubmit,
  });
  successResponse(
    res,
    autoSubmit
      ? 'Device material issue request submitted successfully.'
      : 'Device material issue request drafted successfully.',
    request,
  );
};

export const listRequests = async (req: any, res: Response) => {
  const response = await listDeviceMaterialIssues(req.body, req.user);
  successResponse(res, 'Device material issue list fetched successfully.', response);
};

export const getRequest = async (req: Request, res: Response) => {
  const { id } = req.params;
  const request = await getDeviceMaterialIssueById(id);
  successResponse(res, 'Device material issue request fetched successfully.', request);
};

export const updateRequest = async (req: any, res: Response) => {
  const { id } = req.params;
  const request = await updateDeviceMaterialIssue({
    id,
    updates: req.body,
    user: req.user,
  });
  successResponse(res, 'Device material issue request updated successfully.', request);
};

export const transitionStatus = async (req: any, res: Response) => {
  const { id } = req.params;
  const { newStatus, notes, override } = req.body ?? {};

  const request = await transitionDeviceMaterialIssueStatus({
    id,
    newStatus,
    notes,
    override,
    user: req.user,
  });
  successResponse(res, 'Status updated successfully.', request);
};

export const handleAttachmentUpload = async (req: any, res: Response) => {
  const { id } = req.params;
  if (!req.file) {
    throw createError('FILE_NOT_UPLOADED');
  }

  const attachment = await addAttachment({
    id,
    user: req.user,
    attachment: {
      filename: req.file.filename,
      path: getPublicFilePath('device-material-attachments', req.file.filename),
    },
  });

  successResponse(res, 'Attachment uploaded successfully.', attachment);
};

export const deleteAttachment = async (req: Request, res: Response) => {
  const { id } = req.params;
  const { path: filePath } = req.query as { path: string };

  const normalizedPath = path.normalize(filePath);
  if (normalizedPath.includes('..')) {
    throw createError('INVALID_FILE_PATH');
  }

  const absolutePath = path.join(process.cwd(), normalizedPath);
  if (fs.existsSync(absolutePath)) {
    fs.unlinkSync(absolutePath);
  }

  await removeAttachment({
    id,
    path: filePath,
  });

  successResponse(res, 'Attachment deleted successfully.');
};

export const getAttachment = (req: Request, res: Response) => {
  const { path: filePath } = req.query as { path: string };
  const normalizedPath = path.normalize(filePath);
  if (normalizedPath.includes('..')) {
    throw createError('INVALID_FILE_PATH');
  }

  const absolutePath = path.join(process.cwd(), normalizedPath);
  if (!fs.existsSync(absolutePath)) {
    throw createError('FILE_NOT_FOUND');
  }

  res.sendFile(absolutePath);
};

export const uploadSignature = async (req: Request, res: Response) => {
  if (!req.file) {
    throw createError('FILE_NOT_UPLOADED');
  }

  successResponse(res, 'Signature uploaded successfully.', {
    filename: req.file.filename,
    path: getPublicFilePath('device-material-signatures', req.file.filename),
  });
};

export const storeIssueSignoff = async (req: any, res: Response) => {
  const { id } = req.params;
  const { batch_number } = req.body ?? {};

  const request = await prepareDeviceMaterialIssueForPickup({
    id,
    batchNumber: batch_number,
    user: req.user,
  });

  successResponse(res, 'Store issuance recorded successfully.', request);
};

export const acknowledgePickup = async (req: any, res: Response) => {
  const { id } = req.params;
  const { name, acknowledgement, signature_path, metadata, override, overrideReason } =
    req.body ?? {};

  const request = await recordRecipientSignature({
    id,
    signature: {
      name,
      acknowledgement,
      signature_path,
      metadata,
    },
    user: req.user,
    override,
    overrideReason,
  });

  successResponse(
    res,
    'Device material issue request acknowledged successfully.',
    request,
  );
};

export const getQueueHead = async (_req: Request, res: Response) => {
  const request = await getNextReadyForPickup();
  successResponse(res, 'Next device material issue request fetched.', request);
};

export const reopenRequest = async (req: any, res: Response) => {
  const { id } = req.params;
  const request = await transitionDeviceMaterialIssueStatus({
    id,
    newStatus: DeviceMaterialIssueStatus.UNDER_REVIEW,
    user: req.user,
    notes: 'Request reopened by administrator.',
    override: true,
  });

  successResponse(res, 'Request reopened successfully.', request);
};

export const downloadPdf = async (req: Request, res: Response) => {
  const { id } = req.params;
  const request: any = await getDeviceMaterialIssueById(id);
  await downloadDeviceMaterialIssuePdf(request, res);
};
