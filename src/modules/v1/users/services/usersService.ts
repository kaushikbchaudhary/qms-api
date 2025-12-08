import UserModal from "../../../../models/userModal";
import { encryptSync } from "../../../../utils/cipher";
import { createError } from "../../../../utils/createError";

const normalizeEmail = (email?: string) =>
  typeof email === 'string' ? email.trim().toLowerCase() : undefined;

const auditEvent = (type: string, actor?: any, meta?: any) => ({
  type,
  by: actor ?? 'SYSTEM',
  at: new Date(),
  meta,
});

type CreateUserResult = { user: any; created: boolean; restored: boolean };

const findExistingUser = async (conditions: any[]) => {
  if (!conditions.length) return null;
  const query = UserModal.findOne({ $or: conditions })
    .select('+active isDeleted deletedAt deletedReason restoredAt restoredBy auditLog');
  query.setOptions({ includeDeleted: true });
  return await query;
};

const restoreExistingUser = async (existing: any, payload: any, actor: any): Promise<CreateUserResult> => {
  const restoredBy = actor?._id ?? actor?.id ?? actor ?? 'SYSTEM';
  existing.isDeleted = false;
  (existing as any).deletedAt = null;
  (existing as any).deletedReason = null;
  existing.restoredAt = new Date();
  existing.restoredBy = restoredBy;
  existing.active = true;

  ['firstName', 'middleName', 'lastName', 'profilePicture', 'signature', 'role', 'organization', 'countryCode'].forEach((field) => {
    if (payload[field] !== undefined) {
      (existing as any)[field] = payload[field];
    }
  });

  existing.password = payload.password;
  existing.isPasswordTemporary = payload.isPasswordTemporary;
  existing.isVerified = payload.isVerified ?? existing.isVerified ?? false;
  const log = Array.isArray((existing as any).auditLog) ? (existing as any).auditLog : [];
  log.push(auditEvent('USER_RESTORED', restoredBy, { reason: 'attempted create matched soft-deleted/inactive user' }));
  (existing as any).auditLog = log;

  await existing.save();
  return { user: existing, created: false, restored: true };
};

const buildSearchConditions = (payload: any) => {
  const conditions: any[] = [];
  if (payload.emailId) {
    conditions.push({ emailId: encryptSync(payload.emailId) });
  }
  if (payload.contact) {
    conditions.push({ contact: encryptSync(payload.contact) });
  }
  return conditions;
};

export const createUsers = async (data: any, actor?: any): Promise<CreateUserResult> => {
  const payload = { ...data };

  if (payload.emailId && typeof payload.emailId === 'string') {
    payload.emailId = normalizeEmail(payload.emailId);
  }

  if (!payload.password || typeof payload.password !== 'string') {
    payload.password = '000000';
  }

  payload.isPasswordTemporary = payload.isPasswordTemporary ?? true;

  const searchConditions = buildSearchConditions(payload);

  let existing = await findExistingUser(searchConditions);

  const isSoftDeleted = existing
    ? existing.isDeleted || existing.active === false || Boolean((existing as any).deletedAt)
    : false;

  if (existing && !isSoftDeleted) {
    // Ensure record is visible/active and return it instead of erroring
    const log = Array.isArray((existing as any).auditLog) ? (existing as any).auditLog : [];
    log.push(auditEvent('USER_ALREADY_EXISTS', actor?._id ?? actor?.id ?? actor ?? 'SYSTEM'));
    (existing as any).auditLog = log;
    if (existing.isDeleted || existing.active === false) {
      existing.isDeleted = false;
      existing.active = true;
      (existing as any).deletedAt = null;
    }
    await existing.save();
    return { user: existing, created: false, restored: false };
  }

  if (existing && isSoftDeleted) {
    return await restoreExistingUser(existing, payload, actor);
  }

  try {
    const created = await UserModal.create({
      ...payload,
      auditLog: [auditEvent('USER_CREATED', actor?._id ?? actor?.id ?? actor ?? 'SYSTEM')],
    });
    return { user: created, created: true, restored: false };
  } catch (error: any) {
    const code = error?.code;
    const keyPattern = error?.keyPattern ?? {};
    if (code === 11000 && (keyPattern.emailId || keyPattern.contact)) {
      // Duplicate detected: attempt restore path
      existing = await findExistingUser(searchConditions);
      const softDeleted = existing ? existing.isDeleted || existing.active === false || Boolean((existing as any).deletedAt) : false;
      if (existing && softDeleted) {
        return await restoreExistingUser(existing, payload, actor);
      }
      if (existing) {
        return { user: existing, created: false, restored: false };
      }
      throw createError('USER_ALREADY_EXISTS');
    }
    throw error;
  }
};

export const listUsers = async (data: any = {}) => {
  if (!data.sort_by) data.sort_by = 'updated_on';
  return await (UserModal as any).paginate(data, { 'archived_on': null });
};

export const softDeleteUser = async (userId: string, reason?: string, actor?: any) => {
  const updatePayload: Record<string, any> = {
    isDeleted: true,
    deletedAt: new Date(),
    deletedReason: reason ?? null,
    active: false,
    $push: {
      auditLog: auditEvent('USER_SOFT_DELETED', actor?._id ?? actor?.id ?? actor ?? 'SYSTEM', { reason }),
    },
  };

  const result = await UserModal.findByIdAndUpdate(
    userId,
    updatePayload,
    { new: true, includeDeleted: true }
  );

  if (!result) {
    throw createError('USER_NOT_FOUND');
  }

  return result;
};
