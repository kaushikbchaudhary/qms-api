import { NextFunction, Request, Response } from 'express';
// import * as complaintService from '../services/complaintService';
import * as userService from '../services/usersService';
import { successResponse } from '../../../../utils/httpResponse';
import { createError } from '../../../../utils/createError';
import { getPublicFilePath } from '../../../../utils/common';
import path from 'path';
import fs from 'fs';
import UserModal from "../../../../models/userModal";

export const createUsers = async (req: Request, res: Response) => {
  const response = await userService.createUsers(req.body);
  successResponse(res, "User created successfully.", response);
}

export const listUsers = async (req: Request, res: Response) => {
  const response = await userService.listUsers(req.body);
  successResponse(res, "Complaint list fetched successfully.", response);
}

export const getUserById = async (req: Request, res: Response) => {
    const userId = req.params.id;
    if (!userId) throw createError("USER_ID_REQUIRED");

    const response = await UserModal.findById(userId);
    if (!response) throw createError("USER_NOT_FOUND");

    successResponse(res, "User fetched successfully.", response);
}

export const updateUserById = async (req: Request, res: Response) => {
    const userId = req.params.id;
    if (!userId) throw createError("USER_ID_REQUIRED");

    const response = await UserModal.findByIdAndUpdate({_id:userId}, req.body, { new: true, runValidators: true });
    successResponse(res, "User updated successfully.", response);
}

export const deleteMe = async (req: any, res: Response) => {
    const userId = req.params.id || req.user.id;
     await UserModal.findByIdAndUpdate({id:userId}, {
        active: false,
        ...(req?.user?.id && { updatedBy: { id: req.user.id, name: `${req?.user?.firstName} ${req?.user?.lastName}` } }),
    });
    return res.status(204).end();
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

export const uploadSignature = (req: Request, res: Response) => {
  if (!req.file) throw createError('FILE_NOT_UPLOADED');

  successResponse(res, 'Signature uploaded successfully.', {
    filename: req.file.filename,
    path: getPublicFilePath('user-signatures', req.file.filename),
    uploadedAt: new Date(),
  });
}

export const getSignature = (req: Request, res: Response, next: NextFunction) => {
  const { path: filePath } = req.query as { path: string };
  if (!filePath) throw createError('FILE_NOT_FOUND');

  const normalizedPath = path.normalize(filePath);
  if (!normalizedPath.startsWith('uploads/user-signatures/')) {
    throw createError('INVALID_FILE_PATH');
  }

  const absolutePath = path.join(process.cwd(), normalizedPath);
  if (!fs.existsSync(absolutePath)) {
    throw createError('FILE_NOT_FOUND');
  }

  return res.sendFile(absolutePath, (error) => {
    if (error) {
      console.error('Failed to stream signature file:', error);
      if (!res.headersSent) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
          next(createError('FILE_NOT_FOUND'));
        } else {
          next(error);
        }
      }
    }
  });
}

export const deleteSignature = async (req: Request, res: Response) => {
  const { path: filePath } = req.query as { path: string };
  if (!filePath) throw createError('FILE_NOT_FOUND');

  const normalizedPath = path.normalize(filePath);
  if (!normalizedPath.startsWith('uploads/user-signatures/')) {
    throw createError('INVALID_FILE_PATH');
  }

  const absolutePath = path.join(process.cwd(), normalizedPath);
  if (fs.existsSync(absolutePath)) {
    try {
      await fs.promises.unlink(absolutePath);
    } catch (error) {
      console.warn('Failed to remove signature file:', error);
    }
  }

  successResponse(res, 'Signature deleted successfully.', {});
}
