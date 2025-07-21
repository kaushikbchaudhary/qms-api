import { MasterModel } from "../../../../models/masterModel";

export const lookupMaster = async (type: string) => {
  return await MasterModel.find({ type }, { name: 1, type: 1 });
}
