import express, { Request, Response, Application } from "express";
import dotenv from "dotenv";
import mongoose from 'mongoose';
import router from "./routes";
import { errorHandler } from "./middleware/errorHandler";
import { getAndSetSecretsToRedis } from "./config/secretManager";
import { initRedis, redisClient } from "./config/redisClient";
import { connectToMongo } from "./config/mongoClient";
import { successResponse } from "./utils/httpResponse";

dotenv.config({ override: true, quiet: true });

// Create an Express application
const app: Application = express();

// Specify the port number for the server
const port: number = Number(process?.env?.PORT || 7002);

app.use(express.json());
app.use("/api", router);

app.get('/', (req: Request, res: Response) => {
  successResponse(res, 'Hello, This is the root path of the server.');
});

// 404 Not Found Handler
interface HttpError extends Error {
  status?: number;
}
app.use((req: Request, res: Response, next: Function) => {
  const err: HttpError = new Error(`Route ${req.originalUrl} not found`);
  err.status = 404;
  next(err);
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
