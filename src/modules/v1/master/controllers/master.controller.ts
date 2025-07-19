import { Request, Response, NextFunction } from 'express';
import { masterLookupService } from '../services/master.service';
import { successResponse } from '../../../../utils/httpResponse';
import { createError } from '../../../../utils/createError';

export const masterLookupController = async (req: Request, res: Response) => {
  if (!req.query.master_type) {
    throw createError('VALIDATION_ERROR', 'master_type is required.');
  }

  const response = await masterLookupService(req.query.master_type as string);
  successResponse(res, "Master lookup has been fetched successfully.", response);
}
