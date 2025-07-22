import { Request, Response } from 'express';
import * as complaintService from '../services/complaintService';
import { successResponse } from '../../../../utils/httpResponse';
import { createError } from '../../../../utils/createError';
import { getPublicFilePath } from '../../../../utils/common';
import path from 'path';
import fs from 'fs';

export const createComplaint = async (req: Request, res: Response) => {
  const response = await complaintService.createComplaint(req.body);
  successResponse(res, "Complaint created successfully.", response);
}

export const listComplaint = async (req: Request, res: Response) => {
  const response = await complaintService.listComplaint(req.body);
  successResponse(res, "Complaint list fetched successfully.", response);
}

export const handleAttachmentUpload = (req: Request, res: Response) => {
  if (!req.file) throw createError("FILE_NOT_UPLOADED");

  successResponse(res, "Complaint attachment uploaded successfully.", {
    filename: req.file.filename,
    path: getPublicFilePath('complaint-attachments', req.file.filename)
  });
}

export const getComplaintAttachment = (req: Request, res: Response) => {
  const { path: filePath } = req.query as { path: string };

  // Basic security check: prevent directory traversal
  if (filePath?.includes('..')) {
    throw createError('INVALID_FILE_PATH');
  }

  // Resolve the absolute file path
  const absolutePath = path.join(process.cwd(), 'src', filePath);

  if (!fs.existsSync(absolutePath)) {
    throw createError('FILE_NOT_FOUND');
  }

  res.sendFile(absolutePath);
}
