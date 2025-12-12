import { Request, Response } from 'express';
import { successResponse } from '../../../../utils/httpResponse';
import {
  createMrnConfig,
  deleteMrnConfig,
  getMrnConfigByType,
  listMrnConfigs,
  updateMrnConfig,
} from '../../../../services/mrnPatternService';

export const listConfigs = async (_req: Request, res: Response) => {
  const configs = await listMrnConfigs();
  successResponse(res, 'MRN configurations fetched successfully.', configs);
};

export const getConfig = async (req: Request, res: Response) => {
  const config = await getMrnConfigByType(req.params.mrnType as string);
  successResponse(res, 'MRN configuration fetched successfully.', config);
};

export const createConfig = async (req: Request, res: Response) => {
  const created = await createMrnConfig(req.body);
  successResponse(res, 'MRN configuration created successfully.', created);
};

export const updateConfig = async (req: Request, res: Response) => {
  const updated = await updateMrnConfig(req.params.mrnType as string, req.body);
  successResponse(res, 'MRN configuration updated successfully.', updated);
};

export const removeConfig = async (req: Request, res: Response) => {
  await deleteMrnConfig(req.params.mrnType as string);
  successResponse(res, 'MRN configuration deleted successfully.', {});
};
