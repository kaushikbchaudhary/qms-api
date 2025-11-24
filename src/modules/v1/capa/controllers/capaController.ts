import { Response } from 'express';
import { successResponse } from '../../../../utils/httpResponse';
import { createCapaRecord, listAvailableCapas, findCapaByIdentifier, listCapas, generateCapaPdfById } from '../services/capaService';
import { CreateCapaSchema } from '../validators/capaSchema';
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

export const createCapa = async (req: any, res: Response) => {
  const payload = CreateCapaSchema.parse(req.body);
  const result = await runWithTransaction((session) =>
    createCapaRecord(payload, req.user, session)
  );

  successResponse(res, 'CAPA record created successfully.', {
    capaId: result.capaId,
    fileUrl: result.fileUrl,
    fileBase64: result.fileBase64,
    filename: result.filename,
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

export const listCapaRecords = async (req: any, res: Response) => {
  const { page, pageSize, search } = req.query ?? {};
  const response = await listCapas({
    page: page ? Number(page) : undefined,
    pageSize: pageSize ? Number(pageSize) : undefined,
    search: typeof search === 'string' ? search : undefined,
  });

  successResponse(res, 'CAPA records fetched successfully.', response);
};

export const streamCapaPdf = async (req: any, res: Response) => {
  const { capaId } = req.params;
  const { buffer, filename } = await generateCapaPdfById(capaId);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.send(buffer);
};
