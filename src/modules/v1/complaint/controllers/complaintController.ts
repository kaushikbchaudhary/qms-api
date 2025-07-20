import { Request, Response } from 'express';
import * as complaintService from '../services/complaintService';

export const createComplaint = async (req: Request, res: Response) => {
  try {
    const data = await complaintService.createComplaint(req.body);
    res.status(201).json({ success: true, data });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};

export const updateComplaint = async (req: Request, res: Response) => {
  try {
    const data = await complaintService.updateComplaint(req.params.id, req.body);
    res.status(200).json({ success: true, data });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};

export const getComplaints = async (req: Request, res: Response) => {
  try {
    const data = await complaintService.getComplaints(req.query);
    res.status(200).json({ success: true, data });
  } catch (err: any) {
    res.status(400).json({ success: false, message: err.message });
  }
};
