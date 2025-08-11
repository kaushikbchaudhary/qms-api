import { ComplaintModel } from "../../../../models/complaintModel";
import {createError} from "../../../../utils/createError";
import {isValidTransition} from "../../../../utils/complaintHelpers";
import {ComplaintStatusType} from "../../../../constants/common";

export const createComplaint = async (data: any) => {
  return await ComplaintModel.create(data);
}

export const listComplaint = async (data: any = {}) => {
  if (!data.sort_by) data.sort_by = 'updated_on';
  return await (ComplaintModel as any).paginate(data, { 'archived_on': null });
}

// complaint.service.ts
export const updateComplaintStatus = async ({
                                              id,
                                              newStatus,
                                              comments,
                                              user
                                            }: {
  id: string;
  newStatus: ComplaintStatusType;
  comments?: string;
  user: any;
}) => {
    console.log('newStatus______', newStatus);
  const complaint: any = await ComplaintModel.findById(id);
  console.log('complaint', complaint);
  if (!complaint) throw createError("COMPLAINT_NOT_FOUND");

  if (!isValidTransition(user.role[0], complaint.status, newStatus)) {
    throw createError("INVALID_STATUS_TRANSITION");
  }

  complaint.status = newStatus;
  complaint.status_history.push({
    status: newStatus,
    changed_by: user._id,
    comments
  });

  await complaint.save();
  return complaint;
};
