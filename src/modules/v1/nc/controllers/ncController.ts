import { Response } from 'express';
import { successResponse } from '../../../../utils/httpResponse';
import { CreateNcSchema } from '../validators/ncSchema';
import { createNcRecord, listNcRecords } from '../services/ncService';

export const createNc = async (req: any, res: Response) => {
  const payload = CreateNcSchema.parse(req.body);
  const result = await createNcRecord(payload, req.user);

  successResponse(res, 'NC record created successfully.', {
    ncNumber: result.ncNumber,
    fileUrl: result.fileUrl,
  });
};

export const listNc = async (req: any, res: Response) => {
  const { page, pageSize, search } = req.query ?? {};
  const response = await listNcRecords({
    page: page ? Number(page) : undefined,
    pageSize: pageSize ? Number(pageSize) : undefined,
    search: typeof search === 'string' ? search : undefined,
  });

  successResponse(res, 'NC records fetched successfully.', response);
};
