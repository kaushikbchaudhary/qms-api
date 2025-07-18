import { Response } from "express";

export const successResponse = <T>(
  res: Response,
  message = "Success",
  data: T = {} as T,
) => {
  res.status(200).json({
    success: true,
    message,
    data
  });
}

export const errorResponse = (
  res: Response,
  message = "Error",
  status = 500,
  code = "INTERNAL_ERROR",
  errors?: { field: string; message: string }[],
) => {
  res.status(status).json({
    success: false,
    code,
    message,
    ...(errors && { errors }),
  });
}
