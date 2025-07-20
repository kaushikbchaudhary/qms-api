import { z } from "zod";
import { MasterType, MasterTypes } from "../../../../models/masterModel";

const QuerySchema = z.object({
  master_type: z.string()
    .min(1, "master_type is required")
    .refine((val: string): val is MasterType => {
      return MasterTypes.includes(val);
    }, {
      message: "master_type must be one of CUSTOMER_COMMUNICATION, COMPLAINT_TYPE, RESOLUTION_METHOD, ROOT_CAUSE, or FINAL_DISPOSITION",
    }),
});

export const masterLookup = { QuerySchema }
