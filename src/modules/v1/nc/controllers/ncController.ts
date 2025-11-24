import { Response } from 'express';
import { successResponse } from '../../../../utils/httpResponse';
import { CreateNcSchema } from '../validators/ncSchema';
import { createNcRecord, listNcRecords, generateNcPdfByNumber } from '../services/ncService';
import mongoose, { ClientSession } from 'mongoose';

const runWithTransaction = async <T>(handler: (session: ClientSession) => Promise<T>): Promise<T> => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const result = await handler(session);
    await session.commitTransaction();
    return result;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

export const createNc = async (req: any, res: Response) => {
  const payload = CreateNcSchema.parse(req.body);
  const result = await runWithTransaction((session) =>
    createNcRecord(payload, req.user, session)
  );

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
