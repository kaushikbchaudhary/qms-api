import { Response } from 'express';
import { successResponse } from '../../../../utils/httpResponse';
import { CreateNcSchema } from '../validators/ncSchema';
import { createNcRecord, listNcRecords, generateNcPdfByNumber } from '../services/ncService';

export const createNc = async (req: any, res: Response) => {
  const payload = CreateNcSchema.parse(req.body);
  const result = await createNcRecord(payload, req.user);

  successResponse(res, 'NC record created successfully.', {
    ncNumber: result.ncNumber,
    fileUrl: result.fileUrl,
    fileBase64: result.fileBase64,
    filename: result.filename,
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

export const streamNcPdf = async (req: any, res: Response) => {
  const { ncNumber } = req.params;
  const { buffer, filename } = await generateNcPdfByNumber(ncNumber);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
};
