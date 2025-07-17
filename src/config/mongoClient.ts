import mongoose from 'mongoose';

export const connectToMongo = async (): Promise<void> => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    throw new Error('MONGO_URI not defined in environment variables.');
  }

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000,  // Timeout after 5 seconds   
    });

    console.log('MongoDB connected.');
  } catch (error) {
    console.error('MongoDB connection error:', error);
    process.exit(1);
  }
}
