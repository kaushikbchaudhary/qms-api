import { Response } from 'express';
import { successResponse } from '../../../../utils/httpResponse';
import { createCapaRecord, listAvailableCapas, findCapaByIdentifier } from '../services/capaService';
import { CreateCapaSchema } from '../validators/capaSchema';

export const createCapa = async (req: any, res: Response) => {
  const payload = CreateCapaSchema.parse(req.body);
  const result = await createCapaRecord(payload, req.user);

  successResponse(res, 'CAPA record created successfully.', {
    capaId: result.capaId,
    fileUrl: result.fileUrl,
  });
};

export const getAvailableCapas = async (_req: any, res: Response) => {
  const capas = await listAvailableCapas();
  successResponse(res, 'Available CAPA records fetched successfully.', {
    list: capas,
  });
};

export const getCapaById = async (req: any, res: Response) => {
  const { capaId } = req.params;
  const requireAvailable = req.query?.onlyAvailable !== 'false';

  const capa = await findCapaByIdentifier(capaId, { requireAvailable });

  successResponse(res, 'CAPA record fetched successfully.', {
    capa,
  });
};
