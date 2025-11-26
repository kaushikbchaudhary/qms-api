import { z } from 'zod';

export const DeviceLifecycleLookupSchema = z.object({
  serialNo: z.string().min(1, 'Serial number is required'),
  fromDate: z.string().optional(),
  toDate: z.string().optional(),
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(500).optional(),
});

export const DeviceLifecycleExportSchema = DeviceLifecycleLookupSchema;

export type DeviceLifecycleLookupInput = z.infer<typeof DeviceLifecycleLookupSchema>;
