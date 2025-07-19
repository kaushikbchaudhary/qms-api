import { MasterModel } from "../../../../models/master.model";

export const masterLookupService = async (master_type: string) => {
  return await MasterModel.find({ master_type }, { master_name: 1, master_type: 1 });
}
