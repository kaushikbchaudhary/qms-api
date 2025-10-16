import { z } from 'zod';
import { DeviceMaterialIssueStatus } from '../../../../constants/deviceMaterialIssue';

export const CreateDeviceMaterialIssueSchema = z.object({
  requester_snapshot: z
    .object({
      name: z.string().min(1).optional(),
      department: z.string().optional(),
      contact_number: z.string().optional(),
      email: z.string().email().optional(),
      employee_id: z.string().optional(),
    })
    .optional(),
  device_details: z.object({
    category: z.string().min(1, 'Device category is required.'),
    model: z.string().optional(),
    specification: z.string().optional(),
    serial_number: z.string().optional(),
    quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1.'),
    unit: z.string().optional(),
    expected_use_duration: z.string().optional(),
  }),
  purpose: z.object({
    description: z.string().min(1, 'Purpose description is required.'),
    project_code: z.string().optional(),
    client_reference: z.string().optional(),
    justification: z.string().optional(),
  }),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  autoSubmit: z.boolean().optional(),
  custom_fields: z.record(z.string(), z.any()).optional(),
});

export const ListDeviceMaterialIssueSchema = z.object({
  page_index: z.coerce.number().int().min(1).optional(),
  page_size: z.coerce.number().int().min(1).max(200).optional(),
  sort_by: z.string().optional(),
  sort_order: z.union([z.literal(1), z.literal(-1)]).optional(),
  status: z.nativeEnum(DeviceMaterialIssueStatus).optional(),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  requested_by: z.string().optional(),
  filters: z
    .array(
      z.object({
        field: z.string(),
        operator: z.string(),
        value: z.any(),
      }),
    )
    .optional(),
  global_filter: z.array(z.string()).optional(),
  global_value: z.string().optional(),
});

export const UpdateDeviceMaterialIssueSchema = z.object({
  requester_snapshot: CreateDeviceMaterialIssueSchema.shape.requester_snapshot.optional(),
  device_details: CreateDeviceMaterialIssueSchema.shape.device_details.optional(),
  purpose: CreateDeviceMaterialIssueSchema.shape.purpose.optional(),
  priority: CreateDeviceMaterialIssueSchema.shape.priority.optional(),
  production: z
    .object({
      assigned_to: z.string().optional(),
      assigned_at: z.preprocess((value) => (value ? new Date(value as string) : undefined), z.date().optional()),
      notes: z.string().optional(),
      batch_number: z.string().optional(),
      lot_numbers: z.array(z.string()).optional(),
      prepared_on: z.preprocess((value) => (value ? new Date(value as string) : undefined), z.date().optional()),
    })
    .optional(),
  approval: z
    .object({
      approved_by: z.string().optional(),
      approved_at: z.preprocess((value) => (value ? new Date(value as string) : undefined), z.date().optional()),
      notes: z.string().optional(),
    })
    .optional(),
  pickup: z
    .object({
      scheduled_for: z.preprocess((value) => (value ? new Date(value as string) : undefined), z.date().optional()),
      location: z.string().optional(),
    })
    .optional(),
  quality_checks: z
    .object({
      checklist: z.array(z.string()).optional(),
      completed_by: z.string().optional(),
      completed_at: z.preprocess((value) => (value ? new Date(value as string) : undefined), z.date().optional()),
      remarks: z.string().optional(),
    })
    .optional(),
  custom_fields: z.record(z.string(), z.any()).optional(),
});

export const TransitionDeviceMaterialIssueSchema = z.object({
  newStatus: z.nativeEnum(DeviceMaterialIssueStatus),
  notes: z.string().optional(),
  override: z.boolean().optional(),
});

export const AcknowledgePickupSchema = z.object({
  name: z.string().trim().optional(),
  acknowledgement: z.string().optional(),
  signature_path: z.string().min(1).optional(),
  metadata: z
    .object({
      device_id: z.string().optional(),
      ip_address: z.string().optional(),
      user_agent: z.string().optional(),
    })
    .optional(),
  override: z.boolean().optional(),
  overrideReason: z.string().optional(),
});

export const AttachmentQuerySchema = z.object({
  path: z.string().min(1),
});

export const StoreIssueSchema = z.object({
  batch_number: z.string().trim().min(1, 'Batch or lot number is required.'),
});
