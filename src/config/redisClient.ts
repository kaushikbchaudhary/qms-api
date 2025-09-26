import { createClient } from 'redis';
import config from '../utils/config';

const redisUrl = config.redis.url;
const redisDb = config.redis.db ?? 0;
const redisPassword = config.redis.password;

export const redisClient = createClient({
  url: redisUrl,
  database: redisDb,
  ...(redisPassword ? { password: redisPassword } : {}),
});

redisClient.on('error', (err) => {
  console.error('Redis Client Error:', err);
});

export const initRedis = async () => {
  await redisClient.connect();
  console.log('Connected to Redis.');
}
