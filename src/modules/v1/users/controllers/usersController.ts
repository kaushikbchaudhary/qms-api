import { NextFunction, Request, Response } from 'express';
// import * as complaintService from '../services/complaintService';
import * as userService from '../services/usersService';
import { successResponse } from '../../../../utils/httpResponse';
import { createError } from '../../../../utils/createError';
import { getPublicFilePath } from '../../../../utils/common';
import path from 'path';
import fs from 'fs';
import UserModal from "../../../../models/userModal";
import { verifyPassword } from "../../../../utils/password";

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

export const updatePassword = async (req: any, res: Response) => {
    const userId = req.params.id;
    if (!userId) throw createError("USER_ID_REQUIRED");

    const requesterId = req.user?._id?.toString?.() ?? req.user?.id;
    if (!requesterId || requesterId !== userId) {
        throw createError('UNAUTHORIZED');
    }

    const { currentPassword, newPassword } = req.body as { currentPassword: string; newPassword: string };

    const user: any = await UserModal.findById(userId).select('+password');
    if (!user) throw createError("USER_NOT_FOUND");

    if (!user.password || !verifyPassword(currentPassword, user.password)) {
        throw createError('PASSWORD_MISMATCH');
    }

    if (currentPassword === newPassword) {
        throw createError('VALIDATION_ERROR', 'New password must be different from the current password.');
    }

    user.password = newPassword;
    user.isPasswordTemporary = false;
    await user.save();

    successResponse(res, 'Password updated successfully.');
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

type RequestWithUser = Request & { user?: any };

export const uploadSignature = async (req: RequestWithUser, res: Response) => {
  if (!req.file) throw createError('FILE_NOT_UPLOADED');

  const authenticatedUser = req.user;
  if (!authenticatedUser?._id) {
    throw createError('UNAUTHORIZED');
  }

  const filename = req.file.filename;
  const publicPath = getPublicFilePath('user-signatures', filename);
  const uploadedAt = new Date();

  const previousPath = typeof authenticatedUser.signature === 'string'
    ? authenticatedUser.signature
    : authenticatedUser.signature?.path;

  if (previousPath && previousPath !== publicPath && previousPath.startsWith('uploads/user-signatures/')) {
    const absolutePreviousPath = path.join(process.cwd(), previousPath);
    try {
      if (fs.existsSync(absolutePreviousPath)) {
        await fs.promises.unlink(absolutePreviousPath);
      }
    } catch (error) {
      console.warn('Failed to remove previous signature file:', error);
    }
  }

  authenticatedUser.signature = {
    filename,
    path: publicPath,
    uploadedAt,
  };

  await authenticatedUser.save();

  successResponse(res, 'Signature uploaded successfully.', {
    filename,
    path: publicPath,
    uploadedAt,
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
