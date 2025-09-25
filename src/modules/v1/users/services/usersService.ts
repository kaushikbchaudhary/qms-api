import UserModal from "../../../../models/userModal";

export const createUsers = async (data: any) => {
  const payload = { ...data };

  if (payload.emailId && typeof payload.emailId === 'string') {
    payload.emailId = payload.emailId.trim().toLowerCase();
  }

  if (!payload.password || typeof payload.password !== 'string') {
    payload.password = '000000';
  }

  payload.isPasswordTemporary = payload.isPasswordTemporary ?? true;

  return await UserModal.create(payload);
}

export const listUsers = async (data: any = {}) => {
  if (!data.sort_by) data.sort_by = 'updated_on';
  return await (UserModal as any).paginate(data, { 'archived_on': null });
}
