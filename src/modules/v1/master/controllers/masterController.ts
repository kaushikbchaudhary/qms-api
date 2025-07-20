import { Request, Response } from 'express';
import { masterLookupService } from '../services/masterService';
import { successResponse } from '../../../../utils/httpResponse';

export const masterLookupController = async (req: Request, res: Response) => {
  const response = await masterLookupService(req.query.master_type as string);
  successResponse(res, "Master lookup has been fetched successfully.", response);
}
