import { Request, Response } from 'express';
import * as complaintService from '../services/complaintService';
import { successResponse } from '../../../../utils/httpResponse';

export const createComplaint = async (req: Request, res: Response) => {
  const response = await complaintService.createComplaint(req.body);
  successResponse(res, "Complaint created successfully.", response);
}

// export const updateComplaint = async (req: Request, res: Response) => {
//   try {
//     const data = await complaintService.updateComplaint(req.params.id, req.body);
//     res.status(200).json({ success: true, data });
//   } catch (err: any) {
//     res.status(400).json({ success: false, message: err.message });
//   }
// };

// export const getComplaints = async (req: Request, res: Response) => {
//   try {
//     const data = await complaintService.getComplaints(req.query);
//     res.status(200).json({ success: true, data });
//   } catch (err: any) {
//     res.status(400).json({ success: false, message: err.message });
//   }
// };
