import express, { Request, Response, Application } from "express";
import dotenv from "dotenv";
import mongoose from 'mongoose';
import helmet from "helmet";
import cors from "cors";
import compression from "compression";
import cookieParser from 'cookie-parser';

import apiV1 from './apis/v1';
import { errorHandler } from "./middleware/errorHandler";
import { getAndSetSecretsToRedis } from "./config/secretManager";
import { initRedis, redisClient } from "./config/redisClient";
import { connectToMongo } from "./config/mongoClient";
import { successResponse } from "./utils/httpResponse";
import { createError } from "./utils/createError";
import config from "./utils/config";

dotenv.config({ override: true, quiet: true });

// Create an Express application
const app: Application = express();

// Set security HTTP headers
app.use(helmet());

// Enable cors
app.use(cors({
  origin: config.app.allowOring,
  credentials: true,
}));

// Parse JSON request body
app.use(express.json({ limit: '50mb' }));

// Parse URL-encoded request body
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Enable response compression
app.use(compression());
app.use(cookieParser()); // Add cookie parser middleware
app.use(express.json());
// Default route for the server
app.get('/', (req: Request, res: Response) => {
  const mongoStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
  const redisStatus = redisClient.isOpen ? 'connected' : 'disconnected';

  successResponse(res, 'QMS API is healthy.', {
    mongo: mongoStatus,
    redis: redisStatus,
    uptime: process.uptime()
  });
});

// Api routes for version 1
app.use("/api/v1", apiV1());

// 404 Not Found Handler
app.use((req: Request, res: Response, next: Function) => {
  throw createError('NOT_FOUND');
});

// Error Handler Middleware
app.use(errorHandler);

// Shutdown
const shutdown = async () => {
  console.log('\nShutting down server...');

  try {
    // Close Redis
    if (redisClient.isOpen) {
      await redisClient.quit();
      console.log('Redis client quit cleanly.');
    }

    // Close MongoDB (Mongoose)
    await mongoose.connection.close();
    console.log('MongoDB connection closed.');

    process.exit(0);
  } catch (err: any) {
    console.error('Error during shutdown:', err.message);
    process.exit(1);
  }
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);


// Startup
const startServer = async () => {
  try {
    await initRedis();  // Redis connection
    await getAndSetSecretsToRedis();  // Load secrets into Redis
    await connectToMongo();  // MongoDB connection

    // Specify the port number for the server
    const port: number = Number(process?.env?.PORT || 7002);

    // Start the server and listen on the specified port
    app.listen(port, () => {
      console.log(`Server is running on http://localhost:${port}`);
    });
  } catch (err: any) {
    console.error("Startup failed:", err.message);
    process.exit(1);
  }
}

startServer();
