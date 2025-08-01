import { SecretManagerServiceClient } from '@google-cloud/secret-manager';
import { SecretManagerClass } from '../utils/SecretManagerClass';
import {initRedis, redisClient} from './redisClient';
import {connectToMongo} from "./mongoClient";

const googleCloudClient = new SecretManagerServiceClient();

export enum SecretManagerValues {
  ENCRYPTION_KEY = 'ENCRYPTION_KEY',
  IV_STRING = 'IV_STRING',
  MQTT_URL = 'MQTT_URL',
  MQTT_USER = 'MQTT_USER',
  MQTT_TOKEN = 'MQTT_TOKEN',
}

export let secretManagerClass: SecretManagerClass | null = null;

export const getAndSetSecretsToRedis = async (): Promise<void> => {
  const encryptionKey = await getSecretMangerValueFromRedis(SecretManagerValues.ENCRYPTION_KEY);
  console.log('encryptionKey>>>', encryptionKey);
  if (!encryptionKey) {
    await _setSecretManagerValuesIntoRedis();
  } else {
    const iv = await getSecretMangerValueFromRedis(SecretManagerValues.IV_STRING);
    console.log('iv_________', iv);
    secretManagerClass = new SecretManagerClass(encryptionKey, iv || '');
    console.log('Secrets already exist in Redis.');
  }
};

const _setSecretManagerValuesIntoRedis = async (): Promise<void> => {
  try {
    const [version] = await googleCloudClient.accessSecretVersion({
      name: `projects/${process.env.GOOGLE_PROJECT_ID}/secrets/${process.env.GOOGLE_SECRET_MANAGER_NAME}/versions/${process.env.GOOGLE_SECRET_MANAGER_VERSION}`,
    });

    const secretValues = JSON.parse(version.payload?.data?.toString() || '{}');
    console.log('secretValues', secretValues);

    const encKey = secretValues[SecretManagerValues.ENCRYPTION_KEY];
    console.log('encKey', encKey);
    const ivKey = secretValues[SecretManagerValues.IV_STRING];
    console.log('ivKey', ivKey);

    if (!encKey || !ivKey) {
      throw new Error('Required ENCRYPTION_KEY or IV_STRING missing in secrets.');
    }

    secretManagerClass = new SecretManagerClass(encKey, ivKey);

    for await (const [key, value] of Object.entries(secretValues)) {
      if (key in SecretManagerValues) {
        await redisClient.set(key, value as string);
      }
    }

    console.log('Secrets pulled from GCP and stored in Redis.');
  } catch (err) {
    console.error('Failed to fetch secrets from GCP:', err);
    process.exit(1);
  }
};

export const getSecretMangerValueFromRedis = async (key: string): Promise<string | null> => {
  if (key in SecretManagerValues) {
    return await redisClient.get(key);
  }
  return null;
}


export const ensureSecrets = async () => {
  if (!secretManagerClass) {
    await initRedis();  // Redis connection
    await getAndSetSecretsToRedis();  // Load secrets into Redis
    // await connectToMongo();  // MongoDB connection
    await getAndSetSecretsToRedis();
  }

  if (!secretManagerClass) {
    throw new Error('Failed to initialize secret manager');
  }

  return {
    encKey: secretManagerClass.ENCRYPTION_KEY,
    iv: secretManagerClass.IV_STRING,
  };
};