import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { MasterModel } from '../models/master.model';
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
      { master_name: 'Email', master_type: 'CUSTOMER_COMMUNICATION' },
      { master_name: 'Call', master_type: 'CUSTOMER_COMMUNICATION' },
      { master_name: 'Letter', master_type: 'CUSTOMER_COMMUNICATION' },
      { master_name: 'Other', master_type: 'CUSTOMER_COMMUNICATION' },

      // 2. Type of Complaint
      { master_name: 'Performance Issue', master_type: 'COMPLAINT_TYPE' },
      { master_name: 'Faulty Equipment', master_type: 'COMPLAINT_TYPE' },
      { master_name: 'Installation/Setup Problem', master_type: 'COMPLAINT_TYPE' },
      { master_name: 'Communication or Connectivity Issue', master_type: 'COMPLAINT_TYPE' },
      { master_name: 'User Interface Issue', master_type: 'COMPLAINT_TYPE' },
      { master_name: 'Other', master_type: 'COMPLAINT_TYPE' },

      // 3. Preferred Method of Resolution
      { master_name: 'Replacement', master_type: 'RESOLUTION_METHOD' },
      { master_name: 'Refund', master_type: 'RESOLUTION_METHOD' },
      { master_name: 'Technical Assistance', master_type: 'RESOLUTION_METHOD' },
      { master_name: 'Further Investigation', master_type: 'RESOLUTION_METHOD' },
      { master_name: 'Other', master_type: 'RESOLUTION_METHOD' },

      // 4. Root Cause Identified
      { master_name: 'Device Failure', master_type: 'ROOT_CAUSE' },
      { master_name: 'Manufacturing Issue', master_type: 'ROOT_CAUSE' },
      { master_name: 'Labelling/IFU', master_type: 'ROOT_CAUSE' },
      { master_name: 'Customer Misuse', master_type: 'ROOT_CAUSE' },
      { master_name: 'No Fault Found', master_type: 'ROOT_CAUSE' },
      { master_name: 'Other', master_type: 'ROOT_CAUSE' },

      // 5. Final Disposition
      { master_name: 'Confirmed Device Defect', master_type: 'FINAL_DISPOSITION' },
      { master_name: 'No Fault Found', master_type: 'FINAL_DISPOSITION' },
      { master_name: 'Misuse by Customer', master_type: 'FINAL_DISPOSITION' },
      { master_name: 'Duplicate Complaint', master_type: 'FINAL_DISPOSITION' },
      { master_name: 'Other', master_type: 'FINAL_DISPOSITION' },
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
