// middleware/validateRequest.ts
import { Request, Response, NextFunction } from "express";
import { ZodType, ZodError } from "zod";
import { createError } from "../utils/createError";

interface ValidationSchemas<TBody, TParams, TQuery> {
  body?: ZodType<TBody>;
  params?: ZodType<TParams>;
  query?: ZodType<TQuery>;
}

export const validateRequest = <TBody, TParams, TQuery>(schemas: ValidationSchemas<TBody, TParams, TQuery> = {}) => {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Initialize validation results
      const results = {
        body: schemas.body ? await schemas.body.safeParseAsync(req.body) : { success: true },
        params: schemas.params ? await schemas.params.safeParseAsync(req.params) : { success: true },
        query: schemas.query ? await schemas.query.safeParseAsync(req.query) : { success: true },
      }

      // Collect validation errors
      const errors: { field: string; message: string }[] = [];

      // Process body errors
      if (!results.body.success) {
        (results.body as { error: ZodError }).error.issues.forEach((issue) => {
          errors.push({
            field: `${issue.path.join(".")}`,
            message: issue.message,
          });
        });
      }

      // Process params errors
      if (!results.params.success) {
        (results.params as { error: ZodError }).error.issues.forEach((issue) => {
          errors.push({
            field: `${issue.path.join(".")}`,
            message: issue.message,
          });
        });
      }

      // Process query errors
      if (!results.query.success) {
        (results.query as { error: ZodError }).error.issues.forEach((issue) => {
          errors.push({
            field: `${issue.path.join(".")}`,
            message: issue.message,
          });
        });
      }

      if (errors.length > 0) {
        throw createError("VALIDATION_ERROR", undefined, errors);
      }

      next();
    } catch (error) {
      next(error);
    }
  }
}
