import { Request, Response } from 'express';
import * as complaintService from '../services/complaintService';
import { successResponse } from '../../../../utils/httpResponse';

export const createComplaint = async (req: Request, res: Response) => {
  const response = await complaintService.createComplaint(req.body);
  successResponse(res, "Complaint created successfully.", response);
}

export const listComplaint = async (req: Request, res: Response) => {
  const response = await complaintService.listComplaint(req.body);
  successResponse(res, "Complaint list fetched successfully.", response);
}
