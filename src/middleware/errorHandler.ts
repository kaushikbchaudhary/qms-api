import { Request, Response, NextFunction } from 'express';

interface HttpError extends Error {
  status?: number;
  code?: string;
  errors?: { field: string; message: string }[];
}

export const errorHandler = (
  err: HttpError,
  req: Request,
  res: Response,
  _next: NextFunction
) => {
  const status = err.status || 500;
  const code = err.code || 'INTERNAL_ERROR';
  const message = err.message || 'Internal Server Error';

  console.error(`[Error] ${req.method} ${req.originalUrl}`, {
    code,
    message,
    stack: err.stack,
  });

  res.status(status).json({
    success: false,
    code,
    message,
    ...(err.errors && { errors: err.errors }),
    meta: {
      timestamp: new Date().toISOString(),
      path: req.originalUrl,
      method: req.method,
    }
  });
}
