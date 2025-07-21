import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { MasterModel } from '../models/masterModel';
import { connectToMongo } from '../config/mongoClient';

dotenv.config({ override: true, quiet: true });

/**
 * Seeder script to populate the Master collection with initial data.
 * This script connects to MongoDB and inserts predefined master records.
 */
const seedMasters = async () => {
  try {
    await connectToMongo();
    console.log('Connected to MongoDB.');

    const data = [
      // 1. Customer Communication Mode
      { name: 'Email', type: 'CUSTOMER_COMMUNICATION' },
      { name: 'Call', type: 'CUSTOMER_COMMUNICATION' },
      { name: 'Letter', type: 'CUSTOMER_COMMUNICATION' },
      { name: 'Other', type: 'CUSTOMER_COMMUNICATION' },

      // 2. Type of Complaint
      { name: 'Performance Issue', type: 'COMPLAINT_TYPE' },
      { name: 'Faulty Equipment', type: 'COMPLAINT_TYPE' },
      { name: 'Installation/Setup Problem', type: 'COMPLAINT_TYPE' },
      { name: 'Communication or Connectivity Issue', type: 'COMPLAINT_TYPE' },
      { name: 'User Interface Issue', type: 'COMPLAINT_TYPE' },
      { name: 'Other', type: 'COMPLAINT_TYPE' },

      // 3. Preferred Method of Resolution
      { name: 'Replacement', type: 'RESOLUTION_METHOD' },
      { name: 'Refund', type: 'RESOLUTION_METHOD' },
      { name: 'Technical Assistance', type: 'RESOLUTION_METHOD' },
      { name: 'Further Investigation', type: 'RESOLUTION_METHOD' },
      { name: 'Other', type: 'RESOLUTION_METHOD' },

      // 4. Root Cause Identified
      { name: 'Device Failure', type: 'ROOT_CAUSE' },
      { name: 'Manufacturing Issue', type: 'ROOT_CAUSE' },
      { name: 'Labelling/IFU', type: 'ROOT_CAUSE' },
      { name: 'Customer Misuse', type: 'ROOT_CAUSE' },
      { name: 'No Fault Found', type: 'ROOT_CAUSE' },
      { name: 'Other', type: 'ROOT_CAUSE' },

      // 5. Final Disposition
      { name: 'Confirmed Device Defect', type: 'FINAL_DISPOSITION' },
      { name: 'No Fault Found', type: 'FINAL_DISPOSITION' },
      { name: 'Misuse by Customer', type: 'FINAL_DISPOSITION' },
      { name: 'Duplicate Complaint', type: 'FINAL_DISPOSITION' },
      { name: 'Other', type: 'FINAL_DISPOSITION' },
    ];

    await MasterModel.insertMany(data);
    console.log('Master data seeded successfully.');

    await mongoose.connection.close();
    console.log('MongoDB connection closed.');

    process.exit(0);
  } catch (err: any) {
    console.error('Seeding failed:', err.message);

    await mongoose.connection.close();
    console.log('MongoDB connection closed.');
    process.exit(1);
  }
}

seedMasters();
