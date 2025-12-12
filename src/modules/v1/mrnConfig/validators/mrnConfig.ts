import { z } from 'zod';

const patternSchema = z
  .string()
  .min(1, 'Pattern is required.')
  .refine((val) => val.includes('[SQN]'), 'Pattern must include [SQN] token.');

export const MrnTypeParams = z.object({
  mrnType: z.string().min(1, 'MRN type is required.'),
});

export const CreateMrnConfigBody = z.object({
  mrnType: z.string().min(1, 'MRN type is required.'),
  pattern: patternSchema,
  sequence_no_size: z.number().int().min(1).max(12).optional(),
  current_sequence_no: z.number().int().min(0).optional(),
});

export const UpdateMrnConfigBody = z
  .object({
    pattern: patternSchema.optional(),
    sequence_no_size: z.number().int().min(1).max(12).optional(),
    current_sequence_no: z.number().int().min(0).optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'Provide at least one field to update.',
  );
