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

const requiredText = z.string().trim().min(1, 'This field is required.');

const requiredDate = z.coerce.date().refine((value) => !Number.isNaN(value.getTime()), {
  message: 'Valid report date is required.',
});

const optionalDate = z.preprocess((value) => {
  if (value === undefined || value === null) {
    return undefined;
  }
  if (typeof value === 'string' && value.trim().length === 0) {
    return undefined;
  }
  return value;
}, z.coerce.date().optional());

const sourceEnum = z.enum([
  'incoming-material',
  'in-process-inspection',
  'final-inspection',
  'customer-complaint',
  'post-market-surveillance',
  'other',
]);

export const CreateNcSchema = z
  .object({
    reportDate: requiredDate,
    reportedBy: requiredText,
    department: requiredText,
    ncType: z.enum(['critical', 'major', 'minor']),
    description: requiredText,
    sources: z.array(sourceEnum).optional(),
    sourceOther: sanitizedOptionalString,
    productProcessName: sanitizedOptionalString,
    productCodeOrBatch: sanitizedOptionalString,
    serialNumber: sanitizedOptionalString,
    supplier: sanitizedOptionalString,
    capaRequired: z.boolean().optional().default(false),
    capaNumber: sanitizedOptionalString,
    capaIssuedTo: sanitizedOptionalString,
    noCapaReason: sanitizedOptionalString,
    comments: sanitizedOptionalString,
    qaRemarks: sanitizedOptionalString,
    approverName: sanitizedOptionalString,
    approverDesignation: sanitizedOptionalString,
    approvalDate: optionalDate,
  })
  .superRefine((data, ctx) => {
    if ((data.sources ?? []).includes('other') && !data.sourceOther) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['sourceOther'],
        message: 'Please specify the other source.',
      });
    }

    if (!data.capaRequired && !data.noCapaReason) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['noCapaReason'],
        message: 'Reason is required when CAPA is not required.',
      });
    }
  });

export type CreateNcInput = z.infer<typeof CreateNcSchema>;
