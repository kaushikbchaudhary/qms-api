import { ErrorTypes, ErrorType } from '../constants/errors';
import { AppError } from './AppError';

export const createError = (
  type: ErrorType,
  customMessage?: string,
  errors?: { field: string; message: string }[]
): AppError => {
  const base = ErrorTypes[type];
  return new AppError(customMessage || base.message, base.status, base.code, errors);
}
