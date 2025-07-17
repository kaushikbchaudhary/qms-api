import { Response } from "express";

export const successResponse = (res: Response, data: any, message: string = "Success") => {
  return res.status(200).json({
    status: true,
    message,
    data,
  });
}

export const errorResponse = (res: Response, message: string = "Error", status: number = 500) => {
  return res.status(status).json({
    status: false,
    message,
  });
}
