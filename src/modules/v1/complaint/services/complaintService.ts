import { ComplaintModel } from "../../../../models/complaintModel";

export const createComplaint = async (data: any) => {
  return await ComplaintModel.create(data);
}

export const listComplaint = async (data: any = {}) => {
  if (!data.sort_by) data.sort_by = 'updated_on';
  return await (ComplaintModel as any).paginate(data, { 'archived_on': null });
}

