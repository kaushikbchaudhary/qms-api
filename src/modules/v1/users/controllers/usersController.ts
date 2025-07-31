import { Request, Response } from 'express';
// import * as complaintService from '../services/complaintService';
import * as userService from '../services/usersService';
import { successResponse } from '../../../../utils/httpResponse';
import { createError } from '../../../../utils/createError';
import { getPublicFilePath } from '../../../../utils/common';
import path from 'path';
import fs from 'fs';

export const createUsers = async (req: Request, res: Response) => {
  const response = await userService.createUsers(req.body);
  successResponse(res, "Complaint created successfully.", response);
}

export const listUsers = async (req: Request, res: Response) => {
  const response = await userService.listUsers(req.body);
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

  // Prevent directory traversal securely
  const normalizedPath = path.normalize(filePath);
  if (normalizedPath.includes('..')) {
    throw createError('INVALID_FILE_PATH');
  }

  const absolutePath = path.join(process.cwd(), normalizedPath);
  if (!fs.existsSync(absolutePath)) {
    throw createError('FILE_NOT_FOUND');
  }

  res.sendFile(absolutePath);
}
