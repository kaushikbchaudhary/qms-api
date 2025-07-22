import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError';
import { ErrorTypes } from '../constants/errors';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  let status = err.status || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'Internal Server Error';
  let errors: { field: string; message: string }[] | undefined = err?.errors ?? null;

   // Handle Multer file size error first
  if (err.code === 'LIMIT_FILE_SIZE') {
    const fileTooLarge = ErrorTypes.FILE_TOO_LARGE;
    status = fileTooLarge.status;
    code = fileTooLarge.code;
    message = fileTooLarge.message;
  }

  if (err instanceof AppError) {
    status = err.status;
    code = err.code;
    message = err.message;
    errors = err?.errors;
  }

  // Log the error
  console.error(`[Error] ${req.method} ${req.originalUrl}`, {
    code,
    message,
    stack: err.stack,
  });

  res.status(status).json({
    success: false,
    code,
    message,
    ...(errors && { errors }),
    meta: {
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
      method: req.method,
    }
  });
}
