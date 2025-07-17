import { createClient } from 'redis';

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
const redisDb = parseInt(process.env.REDIS_DB || '0');

export const redisClient = createClient({
  url: redisUrl,
  database: redisDb,
});

redisClient.on('error', (err) => {
  console.error('Redis Client Error:', err);
});

export const initRedis = async () => {
  await redisClient.connect();
  console.log('Connected to Redis.');
}
