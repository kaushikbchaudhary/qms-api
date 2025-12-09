import { Request, Response } from 'express';
import {
  createDeviceMaterialIssue,
  listDeviceMaterialIssues,
  getDeviceMaterialIssueById,
  updateDeviceMaterialIssue,
  transitionDeviceMaterialIssueStatus,
  recordRecipientSignature,
  getNextReadyForPickup,
  prepareDeviceMaterialIssueForPickup,
  deleteDeviceMaterialIssue,
} from '../services/deviceMaterialIssueService';
import { generateDeviceMaterialIssueListPdf } from '../services/deviceMaterialIssueExportService';
import { successResponse } from '../../../../utils/httpResponse';
import { createError } from '../../../../utils/createError';
import { getPublicFilePath } from '../../../../utils/common';
import { DeviceMaterialIssueStatus } from '../../../../constants/deviceMaterialIssue';
import { role as Role } from '../../../../constants/common';
import mongoose, { ClientSession } from 'mongoose';
import { requirePermission } from '../../../../utils/authorization';

const runWithTransaction = async <T>(
  handler: (session: ClientSession) => Promise<T>
): Promise<T> => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const result = await handler(session);
    await session.commitTransaction();
    return result;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

const statusPermissionKey = (status?: string) =>
  status ? `device_issue.transition.${String(status).toLowerCase()}` : '';

export const createRequest = async (req: any, res: Response) => {
  const { autoSubmit, ...payload } = req.body ?? {};
  requirePermission(req, 'device_issue.create');
  const request = await runWithTransaction((session) =>
    createDeviceMaterialIssue({
      payload,
      user: req.user,
      autoSubmit,
      session,
    })
  );
  successResponse(
    res,
    autoSubmit
      ? 'Device material issue request submitted successfully.'
      : 'Device material issue request drafted successfully.',
    request,
  );
};

export const listRequests = async (req: any, res: Response) => {
  requirePermission(req, 'device_issue.create', { legacyCheck: () => true });
  const response = await listDeviceMaterialIssues(req.body, req.user);
  successResponse(res, 'Device material issue list fetched successfully.', response);
};

export const getRequest = async (req: Request, res: Response) => {
  const { id } = req.params;
  requirePermission(req as any, 'device_issue.create', { legacyCheck: () => true });
  const request = await getDeviceMaterialIssueById(id);
  successResponse(res, 'Device material issue request fetched successfully.', request);
};

export const updateRequest = async (req: any, res: Response) => {
  const { id } = req.params;
  requirePermission(req, 'device_issue.create', { legacyCheck: () => true });
  const request = await runWithTransaction((session) =>
    updateDeviceMaterialIssue({
      id,
      updates: req.body,
      user: req.user,
      session,
    })
  );
  successResponse(res, 'Device material issue request updated successfully.', request);
};

export const deleteRequest = async (req: any, res: Response) => {
  const { id } = req.params;
  requirePermission(req, 'device_issue.delete.own_submitted', { legacyCheck: () => true });
  const request = await runWithTransaction((session) =>
    deleteDeviceMaterialIssue({
      id,
      user: req.user,
      session,
    })
  );
  successResponse(res, 'Device material issue request deleted successfully.', request);
};

export const transitionStatus = async (req: any, res: Response) => {
  const { id } = req.params;
  const { newStatus, notes } = req.body ?? {};
  const key = statusPermissionKey(newStatus);
  requirePermission(req, key, { legacyCheck: () => true });

  const request = await runWithTransaction((session) =>
    transitionDeviceMaterialIssueStatus({
      id,
      newStatus,
      notes,
      user: req.user,
      session,
    })
  );
  successResponse(res, 'Status updated successfully.', request);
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
  requirePermission(req, 'device_issue.prepare_pickup', { legacyCheck: () => true });

  const request = await runWithTransaction((session) =>
    prepareDeviceMaterialIssueForPickup({
      id,
      batchNumber: batch_number,
      user: req.user,
      session,
    })
  );

  successResponse(res, 'Store issuance recorded successfully.', request);
};

export const acknowledgePickup = async (req: any, res: Response) => {
  const { id } = req.params;
  const { name, acknowledgement, signature_path, metadata } =
    req.body ?? {};
  requirePermission(req, 'device_issue.transition.issued', { legacyCheck: () => true });

  const request = await runWithTransaction((session) =>
    recordRecipientSignature({
      id,
      signature: {
        name,
        acknowledgement,
        signature_path,
        metadata,
      },
      user: req.user,
      session,
    })
  );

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
  requirePermission(req, 'device_issue.transition.under_review', { legacyCheck: () => true });
  const request = await runWithTransaction((session) =>
    transitionDeviceMaterialIssueStatus({
      id,
      newStatus: DeviceMaterialIssueStatus.UNDER_REVIEW,
      user: req.user,
      notes: 'Request reopened by administrator.',
      session,
    })
  );

  successResponse(res, 'Request reopened successfully.', request);
};

export const exportRequestListPdf = async (req: any, res: Response) => {
  const roles = Array.isArray(req.user?.role)
    ? req.user.role
    : req.user?.role
      ? [req.user.role]
      : [];

  if (!roles.includes(Role.super_admin)) {
    throw createError('ACCESS_DENIED_TO_DEVICE_REQUEST_EXPORT');
  }

  const { buffer, filename } = await generateDeviceMaterialIssueListPdf({
    query: req.body ?? {},
    user: req.user,
  });

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${filename}"`,
  );
  res.send(buffer);
};
