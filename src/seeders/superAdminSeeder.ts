import mongoose from 'mongoose';
// import dotenv from 'dotenv';
import User from '../models/userModal';
// import { encrypt } from '../utils/cipher';
import {role} from "../constants/common";
import {ensureSecrets} from "../config/secretManager"; // Assuming you have this utility

// dotenv.config();
const mongo_url = 'mongodb://admin:HopsSlk2023@191.169.1.10:27017/oom-qms?authSource=admin&retryWrites=true&w=majority' ;
const createSuperAdmin = async () => {
    try {
        // const secrets = await ensureSecrets();

        if (!mongo_url) {
            throw new Error('MONGO_URI is not defined in environment variables');
        }
        await mongoose.connect(mongo_url);

        // Check if super admin already exists
        const superAdminExists = await User.findOne({
            role: { $in: [role.super_admin] }
        });

        if (superAdminExists) {
            console.log('Super admin already exists');
            return process.exit();
        }

        // Create super admin with your current model structure
        const superAdmin = await User.create({
            firstName: 'Super', // Will be encrypted by schema
            lastName: 'Admin',  // Will be encrypted by schema
            emailId: 'kaushikchaudhary730@gmail.com',
            contact: '1234567890',
            countryCode: '+91',
            role: [role.super_admin],
            profilePicture: null, // or add a default profile picture object
            organization: 'Admin Organization',
            loginLimit: 0, // or whatever default you want
            loginLimitDate: null,
            password: '000000',
            isPasswordTemporary: true,
            isVerified: true,
        });

        console.log('Super admin created successfully:', {
            id: superAdmin.id,
            // Decrypt for display purposes if needed
            name: 'Super Admin',
            role: superAdmin.role
        });
        console.log('Super admin created successfully');
        console.log('Super admin created successfully',superAdmin);

        process.exit();
    } catch (error:any) {
        console.error('Error creating super admin:', error?.message);
        process.exit(1);
    }
};

createSuperAdmin();
