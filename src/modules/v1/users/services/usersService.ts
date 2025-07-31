import UserModal from "../../../../models/userModal";

export const createUsers = async (data: any) => {
  return await UserModal.create(data);
}

export const listUsers = async (data: any = {}) => {
  if (!data.sort_by) data.sort_by = 'updated_on';
  return await (UserModal as any).paginate(data, { 'archived_on': null });
}
