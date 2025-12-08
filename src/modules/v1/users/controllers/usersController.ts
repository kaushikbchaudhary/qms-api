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
import { role } from '../../../../constants/common';
import { deleteUserSessions } from "../services/sessionService";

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

    const shouldSoftDelete = req.body?.active === false;
    const response = await UserModal.findByIdAndUpdate({_id:userId}, req.body, { new: true, runValidators: true });
    if (shouldSoftDelete) {
        await deleteUserSessions(userId);
    }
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
    const currentSessionId = (req as any)?.authSessionId as string | undefined;
    await deleteUserSessions(userId, currentSessionId ? { excludeSessionId: currentSessionId } : undefined);

    successResponse(res, 'Password updated successfully.');
}

export const deleteMe = async (req: any, res: Response) => {
    const paramId = req.params?.id;
    const requesterId = req.user?._id?.toString?.() ?? req.user?.id;
    const userId = (paramId ?? requesterId)?.toString();

    if (!userId) {
        throw createError('USER_ID_REQUIRED');
    }

    const updatePayload: Record<string, any> = {
        active: false,
    };

    if (req?.user?.id) {
        updatePayload.updatedBy = {
            id: req.user.id,
            name: `${req?.user?.firstName ?? ''} ${req?.user?.lastName ?? ''}`.trim(),
        };
    }

    const deletedUser = await UserModal.findByIdAndUpdate(
        userId,
        updatePayload,
        { new: true }
    );

    if (!deletedUser) {
        throw createError('USER_NOT_FOUND');
    }

    await deleteUserSessions(userId);

    successResponse(res, 'User deleted successfully.', {
        id: deletedUser._id,
    });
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

  const authenticatedUserId = req.user?._id?.toString?.() ?? req.user?.id;
  if (!authenticatedUserId) {
    throw createError('UNAUTHORIZED');
  }

  const targetUserId = (req.body?.userId as string | undefined)?.trim() || authenticatedUserId;
  if (targetUserId !== authenticatedUserId) {
    const roles = Array.isArray(req.user?.role) ? req.user.role : [];
    if (!roles.includes(role.super_admin)) {
      throw createError('UNAUTHORIZED');
    }
  }

  const filename = req.file.filename;
  const publicPath = getPublicFilePath('user-signatures', filename);
  const uploadedAt = new Date();

  const userDoc = await UserModal.findById(targetUserId);
  if (!userDoc) {
    throw createError('USER_NOT_FOUND');
  }

  const previousPathRaw = typeof userDoc.signature === 'string'
    ? userDoc.signature
    : userDoc.signature?.path;

  if (previousPathRaw && previousPathRaw !== publicPath) {
    const previousPathNormalized = previousPathRaw.replace(/^\/+/, '');
    if (previousPathNormalized.startsWith('uploads/user-signatures/')) {
      const absolutePreviousPath = path.join(process.cwd(), previousPathNormalized);
      try {
        await fs.promises.access(absolutePreviousPath, fs.constants.F_OK);
        await fs.promises.unlink(absolutePreviousPath);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
          console.warn('Failed to remove previous signature file:', error);
        }
      }
    }
  }

  const signaturePayload = {
    filename,
    path: publicPath,
    uploadedAt,
  };

  const updateResult = await UserModal.updateOne(
    { _id: targetUserId },
    { $set: { signature: signaturePayload } }
  );

  if (!updateResult.acknowledged) {
    throw createError('DATABASE_OPERATION_FAILED');
  }

  if (updateResult.matchedCount === 0) {
    throw createError('USER_NOT_FOUND');
  }

  const savedUser = await UserModal.findById(targetUserId);
  if (!savedUser) {
    throw createError('USER_NOT_FOUND');
  }

  req.user = savedUser;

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
