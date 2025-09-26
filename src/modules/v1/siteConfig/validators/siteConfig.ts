import { z } from 'zod';
import { COMPLAINT_SUBMISSION_FIELDS } from '../../../../constants/formRequirements';

const allowedComplaintFields = new Set(COMPLAINT_SUBMISSION_FIELDS.map((field) => field.path));

export const UpdateSiteConfigBody = z.object({
    loginMode: z.enum(['OTP', 'PASSWORD']).optional(),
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
});

export type UpdateSiteConfigInput = z.infer<typeof UpdateSiteConfigBody>;
