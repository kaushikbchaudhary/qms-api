import { z } from 'zod';

export const UpdatePasswordBody = z.object({
    currentPassword: z.string().min(6, { message: 'Current password must be at least 6 characters' }).max(256),
    newPassword: z.string().min(6, { message: 'New password must be at least 6 characters' }).max(256),
});

export type UpdatePasswordInput = z.infer<typeof UpdatePasswordBody>;
