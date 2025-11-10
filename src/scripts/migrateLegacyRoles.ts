import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectToMongo } from '../config/mongoClient';
import User from '../models/userModal';
import { role } from '../constants/common';

dotenv.config();

const LEGACY_ROLE_MAP: Record<string, string | null> = {
  hardware: role.embedded_hardware_firmware,
  'hardware-firmware-engineer': role.embedded_hardware_firmware,
};

const isRoleValue = (value: string): value is role => {
  return Object.values(role).includes(value as role);
};

async function migrateRoles(): Promise<void> {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is not defined. Set it in your environment or .env file.');
    process.exit(1);
  }

  await connectToMongo();
  const legacyRoleKeys = Object.keys(LEGACY_ROLE_MAP);

  const users = await User.find({ role: { $in: legacyRoleKeys } }).select('role emailId');

  if (!users.length) {
    console.log('No users found with legacy roles. Nothing to do.');
    return;
  }

  console.log(`Found ${users.length} users with legacy roles. Migrating…`);
  let updatedCount = 0;

  for (const user of users) {
    const currentRoles: string[] = Array.isArray(user.role) ? user.role : [];
    const nextRoles = currentRoles
      .map((entry) => {
        const replacement = LEGACY_ROLE_MAP[entry];
        if (replacement === undefined) return entry;
        return replacement ?? null;
      })
      .filter((value): value is string => Boolean(value));

    // Remove duplicates and preserve order.
    const deduped = [...new Set(nextRoles)].filter(isRoleValue);

    if (deduped.length === currentRoles.length && deduped.every((value, idx) => value === currentRoles[idx])) {
      continue;
    }

    user.role = deduped;
    await user.save();
    updatedCount += 1;
  }

  console.log(`Role migration complete. Updated ${updatedCount} user(s).`);
}

migrateRoles()
  .catch((error) => {
    console.error('Failed to migrate roles:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.connection.close();
  });
