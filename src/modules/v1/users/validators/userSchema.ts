// schemas/userSchema.ts
import { z } from 'zod';
import { role } from '../../../../constants/common';
const roleValues = Object.values(role) as [string, ...string[]];
const ROLE_INPUT_ALIASES: Record<string, string> = {
    qa: role.quality_assurance,
    'quality-assurance': role.quality_assurance,
};
// Helper for encrypted string validation
const encryptedStringSchema = z.string().min(1, { message: "Required field" });
const optionalEncryptedStringSchema = z.preprocess(
    (value) => {
        if (value === '' || value === null || value === undefined) {
            return undefined;
        }
        return value;
    },
    encryptedStringSchema.optional()
);

export const CreateUserBody = z.object({
    firstName: encryptedStringSchema,
    middleName: optionalEncryptedStringSchema,
    lastName: encryptedStringSchema,
    contact: encryptedStringSchema,
    countryCode: encryptedStringSchema,
    emailId: z.string().email({ message: "Invalid email format" }).optional(),
    role: z.union([
        z.array(z.enum(roleValues))
            .nonempty({ message: "Role array cannot be empty" })
            .max(3, { message: "Maximum 3 roles allowed" }), // Adjust max roles as needed
        z.enum(roleValues)
    ])
        .optional()
        .transform(val => {
            // Ensure consistent output format (always array)
            if (!val) return undefined;
            const asArray = Array.isArray(val) ? val : [val];
            const normalized = asArray.map((item) => ROLE_INPUT_ALIASES[item] ?? item);
            return Array.from(new Set(normalized));
        }),
    organization: encryptedStringSchema.optional(),
    signature: z.object({
        path: z.string().min(1, { message: 'Signature path is required' }),
        filename: z.string().min(1, { message: 'Signature filename is required' }).optional(),
        uploadedAt: z.string().optional(),
    }).optional()
}).strict(); // This will reject any extra fields

export type CreateUserBodyType = z.infer<typeof CreateUserBody>;
