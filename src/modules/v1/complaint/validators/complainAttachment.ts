import { z } from "zod";

const GetAttachmentSchema = z.object({
  path: z.string().min(1, "path is required.")
});

export const complaintAttachment = { GetAttachmentSchema }
