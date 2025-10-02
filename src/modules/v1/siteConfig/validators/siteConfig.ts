import { z } from 'zod';
import {
    COMPLAINT_SUBMISSION_FIELDS,
    INVESTIGATION_FIELDS,
    CUSTOMER_COMMUNICATION_FIELDS,
    COMPLAINT_CLOSURE_FIELDS,
} from '../../../../constants/formRequirements';

const allowedComplaintFields = new Set(COMPLAINT_SUBMISSION_FIELDS.map((field) => field.path));
const allowedInvestigationFields = new Set(INVESTIGATION_FIELDS.map((field) => field.path));
const allowedCustomerCommunicationFields = new Set(CUSTOMER_COMMUNICATION_FIELDS.map((field) => field.path));
const allowedComplaintClosureFields = new Set(COMPLAINT_CLOSURE_FIELDS.map((field) => field.path));

export const UpdateSiteConfigBody = z.object({
    loginMode: z.enum(['OTP', 'PASSWORD']).optional(),
    socketServiceEnabled: z.boolean().optional(),
    complaintSubmissionRequirements: z
        .record(z.string(), z.boolean())
        .optional()
        .superRefine((value, ctx) => {
            if (!value) return;
            Object.keys(value).forEach((key) => {
                if (!allowedComplaintFields.has(key)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `Invalid complaint submission field: ${key}`,
                    });
                }
            });
        }),
    investigationRequirements: z
        .record(z.string(), z.boolean())
        .optional()
        .superRefine((value, ctx) => {
            if (!value) return;
            Object.keys(value).forEach((key) => {
                if (!allowedInvestigationFields.has(key)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `Invalid investigation field: ${key}`,
                    });
                }
            });
        }),
    customerCommunicationRequirements: z
        .record(z.string(), z.boolean())
        .optional()
        .superRefine((value, ctx) => {
            if (!value) return;
            Object.keys(value).forEach((key) => {
                if (!allowedCustomerCommunicationFields.has(key)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `Invalid customer communication field: ${key}`,
                    });
                }
            });
        }),
    complaintClosureRequirements: z
        .record(z.string(), z.boolean())
        .optional()
        .superRefine((value, ctx) => {
            if (!value) return;
            Object.keys(value).forEach((key) => {
                if (!allowedComplaintClosureFields.has(key)) {
                    ctx.addIssue({
                        code: z.ZodIssueCode.custom,
                        message: `Invalid complaint closure field: ${key}`,
                    });
                }
            });
        }),
});

export type UpdateSiteConfigInput = z.infer<typeof UpdateSiteConfigBody>;
