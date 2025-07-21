import { ComplaintModel } from "../../../../models/complaintModel";

export const createComplaint = async (data: any) => {
  return await ComplaintModel.create(data);
}

// export const updateComplaint = async (id: string, data: any) => {
//   return await ComplaintModel.findByIdAndUpdate(id, data, { new: true });
// }

// export const getComplaints = async (query: any) => {
//   const { page = 1, limit = 10 } = query;
//   const skip = (page - 1) * limit;

//   const complaints = await ComplaintModel.find()
//     .skip(skip)
//     .limit(limit)
//     .sort({ created_on: -1 });

//   const total = await ComplaintModel.countDocuments();

//   return { total, page: +page, limit: +limit, complaints };
// }
