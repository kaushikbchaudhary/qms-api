import { Request, Response } from 'express';
import * as masterService from '../services/masterService';
import { successResponse } from '../../../../utils/httpResponse';

export const lookupMaster = async (req: Request, res: Response) => {
  const response = await masterService.lookupMaster(req.query.type as string);
  successResponse(res, "Master lookup has been fetched successfully.", response);
}
