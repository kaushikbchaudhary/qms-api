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

const optionalDateSchema = z.preprocess((value) => {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === 'string' && value.trim().length === 0) {
    return undefined;
  }
  return value;
}, z.coerce.date().optional());

export const CreateCapaSchema = z
  .object({
    capaInitiationDate: dateSchema,
    capaActionCompletionDate: optionalDateSchema,
    sourceOfCapa: sanitizedOptionalString,
    complaintReference: sanitizedOptionalString,
    description: sanitizedOptionalString,
    capaCategory: z
      .enum(['systemic', 'process', 'design', 'supplier', 'training'])
      .optional(),
    impactsSafetyOrCompliance: z.boolean().optional().default(false),
    isRepeated: z.boolean().optional().default(false),
    proceedToCapa: z.boolean().optional().default(false),
    rootCauseAnalysis: sanitizedOptionalString,
    correction: sanitizedOptionalString,
    correctiveAction: sanitizedOptionalString,
    preventiveAction: sanitizedOptionalString,
    extensionJustification: sanitizedOptionalString,
    effectivenessPlan: sanitizedOptionalString,
    effectivenessReviewDueDate: optionalDateSchema,
    isCapaClosed: z.boolean().optional().default(false),
    capaClosureDate: optionalDateSchema,
    createdBy: z.object({
      name: requiredTrimmedString('Prepared by name'),
      designation: requiredTrimmedString('Prepared by designation'),
    }),
  })
  .strict();

export type CreateCapaInput = z.infer<typeof CreateCapaSchema>;
