import { ErrorTypes, ErrorType } from '../constants/errors';

export const createError = (type: ErrorType, customMessage?: string): Error => {
  const base = ErrorTypes[type];
  const err = new Error(customMessage || base.message);
  (err as any).status = base.status;
  (err as any).code = base.code;
  return err;
};
