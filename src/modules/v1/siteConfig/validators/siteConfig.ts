import { z } from 'zod';

export const UpdateSiteConfigBody = z.object({
    loginMode: z.enum(['OTP', 'PASSWORD']).optional(),
});

export type UpdateSiteConfigInput = z.infer<typeof UpdateSiteConfigBody>;
