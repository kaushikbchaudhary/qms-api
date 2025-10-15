import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { Request } from 'express';
import { createError } from '../utils/createError';
import { DOCUMENT_MIME_TYPES, IMAGE_MIME_TYPES, VIDEO_MIME_TYPES } from '../constants/common';

/**
 * Creates a multer middleware for uploading files dynamically to a given path
 * @param fieldName The name of the form-data field
 * @param destinationPath The local folder where the file should be saved
 * @returns Express middleware (multer)
 */
const createFileUploader = (
  fieldName: string,
  destinationPath: string,
  allowedSize: number = 5,
  allowedMimeTypes: string[] = [],
) => {
  // Ensure the destination folder exists
  if (!fs.existsSync(destinationPath)) {
    fs.mkdirSync(destinationPath, { recursive: true });
  }

  const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, destinationPath);
    },
    filename: (_req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      const ext = path.extname(file.originalname);
      cb(null, fieldName + '-' + uniqueSuffix + ext);
    }
  });

  const fileFilter = (req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
    if (allowedMimeTypes.length > 0 && !allowedMimeTypes.includes(file.mimetype)) {
      const err = createError('INVALID_FILE_TYPE');
      return cb(err as any, false);
    }
    cb(null, true);
  };

  return multer({
    storage,
    fileFilter,
    limits: { fileSize: allowedSize * 1024 * 1024 }
  }).single(fieldName);
}

export const complaintAttachmentUpload = createFileUploader(
  'attachment',
  path.join(process.cwd(), 'uploads', 'complaint-attachments'),
  +(process?.env?.MAX_FILE_SIZE_MB_ATTACHMENT ?? 50),
  [...IMAGE_MIME_TYPES, ...DOCUMENT_MIME_TYPES, ...VIDEO_MIME_TYPES]
);

export const investigatorSignatureUpload = createFileUploader(
    'signature',
    path.join(process.cwd(), 'uploads', 'investigator-signatures'),
    +(process?.env?.MAX_FILE_SIZE_MB_ATTACHMENT ?? 50),
    [...IMAGE_MIME_TYPES, ]
);

export const userSignatureUpload = createFileUploader(
  'signature',
  path.join(process.cwd(), 'uploads', 'user-signatures'),
  +(process?.env?.MAX_FILE_SIZE_MB_ATTACHMENT ?? 50),
  [...IMAGE_MIME_TYPES]
)

export const deviceMaterialAttachmentUpload = createFileUploader(
  'attachment',
  path.join(process.cwd(), 'uploads', 'device-material-attachments'),
  +(process?.env?.MAX_FILE_SIZE_MB_ATTACHMENT ?? 50),
  [...IMAGE_MIME_TYPES, ...DOCUMENT_MIME_TYPES, ...VIDEO_MIME_TYPES],
);

export const deviceMaterialSignatureUpload = createFileUploader(
  'signature',
  path.join(process.cwd(), 'uploads', 'device-material-signatures'),
  +(process?.env?.MAX_FILE_SIZE_MB_ATTACHMENT ?? 20),
  [...IMAGE_MIME_TYPES],
);
