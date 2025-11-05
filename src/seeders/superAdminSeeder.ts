import dotenv from 'dotenv';
import mongoose from 'mongoose';
import User from '../models/userModal';
import { role } from '../constants/common';
import { connectToMongo } from '../config/mongoClient';

dotenv.config({ override: true, quiet: true });

const DEFAULT_SUPER_ADMIN = {
  firstName: process.env.SUPER_ADMIN_FIRST_NAME ?? 'Super',
  lastName: process.env.SUPER_ADMIN_LAST_NAME ?? 'Admin',
  emailId: process.env.SUPER_ADMIN_EMAIL ?? 'super.admin@example.com',
  contact: process.env.SUPER_ADMIN_CONTACT ?? '1234567890',
  countryCode: process.env.SUPER_ADMIN_COUNTRY_CODE ?? '+91',
  password: process.env.SUPER_ADMIN_PASSWORD ?? '000000',
  organization: process.env.SUPER_ADMIN_ORGANIZATION ?? 'Admin Organization',
};

const createSuperAdmin = async (): Promise<void> => {
  try {
    await connectToMongo();
    console.log('Connected to MongoDB.');

    const existingAdmin = await User.findOne({
      role: { $in: [role.super_admin] },
    });

    if (existingAdmin) {
      console.log('Super admin already exists. No changes were made.');
      return;
    }

    const superAdmin = await User.create({
      firstName: DEFAULT_SUPER_ADMIN.firstName,
      lastName: DEFAULT_SUPER_ADMIN.lastName,
      emailId: DEFAULT_SUPER_ADMIN.emailId.toLowerCase().trim(),
      contact: DEFAULT_SUPER_ADMIN.contact,
      countryCode: DEFAULT_SUPER_ADMIN.countryCode,
      role: [role.super_admin],
      organization: DEFAULT_SUPER_ADMIN.organization,
      password: DEFAULT_SUPER_ADMIN.password,
      isPasswordTemporary: true,
      isVerified: true,
    });

    console.log('Super admin created successfully:', {
      id: superAdmin.id,
      name: `${DEFAULT_SUPER_ADMIN.firstName} ${DEFAULT_SUPER_ADMIN.lastName}`,
      email: DEFAULT_SUPER_ADMIN.emailId,
      role: superAdmin.role,
    });
  } catch (error: any) {
    console.error('Error creating super admin:', error?.message ?? error);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
    console.log('MongoDB connection closed.');
  }
};

createSuperAdmin()
  .then(() => process.exit(process.exitCode ?? 0))
  .catch((error) => {
    console.error('Unhandled error while creating super admin:', error);
    process.exit(1);
  });
