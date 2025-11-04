import { z } from 'zod';

const sanitizedOptionalString = z
  .union([z.string(), z.undefined(), z.null()])
  .transform((value) => {
    if (value === undefined || value === null) {
      return undefined;
    }
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  });

const requiredTrimmedString = (fieldLabel: string) =>
  z
    .string()
    .transform((value) => value.trim())
    .refine((value) => value.length > 0, { message: `${fieldLabel} is required.` });

const dateSchema = z.coerce
  .date()
  .refine((value) => !Number.isNaN(value.getTime()), {
    message: 'CAPA initiation date is required.',
  });

export const CreateCapaSchema = z
  .object({
    capaInitiationDate: dateSchema,
    sourceOfNonConformance: sanitizedOptionalString,
    description: sanitizedOptionalString,
    isRepeated: z.boolean().optional().default(false),
    proceedToCapa: z.boolean().optional().default(false),
    rootCauseAnalysis: sanitizedOptionalString,
    remarks: sanitizedOptionalString,
    correction: sanitizedOptionalString,
    correctiveAction: sanitizedOptionalString,
    preventiveAction: sanitizedOptionalString,
    createdBy: z.object({
      name: requiredTrimmedString('Prepared by name'),
      designation: requiredTrimmedString('Prepared by designation'),
    }),
  })
  .strict();

export type CreateCapaInput = z.infer<typeof CreateCapaSchema>;
