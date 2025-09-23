import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectToMongo } from '../config/mongoClient';
import { MasterModel } from '../models/masterModel';

dotenv.config({ override: true, quiet: true });

const normalizeKey = (name?: string | null, type?: string | null) => {
  const safeName = name?.trim().toLowerCase();
  const safeType = type?.trim();
  if (!safeName || !safeType) return null;
  return `${safeType}::${safeName}`;
};

const cleanupDuplicateMasters = async () => {
  try {
    await connectToMongo();
    console.log('Connected to MongoDB. Inspecting master records...');

    type MasterRecord = { _id: mongoose.Types.ObjectId; name?: string | null; type?: string | null; created_on?: Date | null };

    const masters = await MasterModel.find({}, { name: 1, type: 1, created_on: 1 })
      .sort({ created_on: 1, _id: 1 })
      .lean()
      .exec() as unknown as MasterRecord[];

    const seenKeys = new Map<string, MasterRecord>();
    const duplicateIds: mongoose.Types.ObjectId[] = [];

    masters.forEach((entry) => {
      const key = normalizeKey(entry.name, entry.type);
      if (!key) {
        return;
      }

      if (!seenKeys.has(key)) {
        seenKeys.set(key, entry);
        return;
      }

      duplicateIds.push(entry._id);
    });

    if (duplicateIds.length === 0) {
      console.log('No duplicate master records found.');
      return;
    }

    console.log(`Found ${duplicateIds.length} duplicate master record(s) to remove.`);
    const deleteResult = await MasterModel.deleteMany({ _id: { $in: duplicateIds } });
    console.log(`Removed ${deleteResult.deletedCount ?? 0} duplicate master record(s).`);
  } catch (error) {
    console.error('Failed to cleanup duplicate masters:', error);
    throw error;
  } finally {
    await mongoose.connection.close();
    console.log('MongoDB connection closed.');
  }
};

cleanupDuplicateMasters()
  .then(() => process.exit(0))
  .catch(() => process.exit(1));
