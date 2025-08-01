import crypto from 'crypto';
import { writeFileSync } from 'fs';
import config from "./config";
const algorithm = 'aes-256-cbc';
const secretManagerClass = {
    ENCRYPTION_KEY: config.secrets.encryption.key,
    IV_STRING: config.secrets.encryption.iv,
}
// Make synchronous versions for Mongoose getters/setters
export const encryptSync = (text: any): string => {
    if (!secretManagerClass) {
        throw new Error('SecretManager not initialized - call getAndSetSecretsToRedis() first');
    }
    if (!text) return text;

    const iv = Buffer.from(secretManagerClass.IV_STRING);
    const cipher = crypto.createCipheriv(
        algorithm,
        Buffer.from(secretManagerClass.ENCRYPTION_KEY),
        iv
    );

    let encrypted = cipher.update(text.toString(), 'utf8', 'hex');
    encrypted += cipher.final('hex');
    return `${iv.toString('hex')}:${encrypted}`;
};

export const decryptSync = (text: any): string => {
    if (!secretManagerClass) {
        throw new Error('SecretManager not initialized - call getAndSetSecretsToRedis() first');
    }
    if (!text) return text;

    try {
        const textParts = text.split(':');
        if (textParts.length < 2) return text;

        const iv = Buffer.from(textParts.shift()!, 'hex');
        const encryptedText = textParts.join(':');
        const decipher = crypto.createDecipheriv(
            algorithm,
            Buffer.from(secretManagerClass.ENCRYPTION_KEY),
            iv
        );

        let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    } catch (error) {
        console.error('Decryption failed:', error);
        return text;
    }
};
const encrypt_file = (buffer: Buffer) => {
  // @ts-ignore
    let iv = Buffer.from(secretManagerClass.IV_STRING);
  // @ts-ignore
    const cipher = crypto.createCipheriv(algorithm, Buffer.from(secretManagerClass.ENCRYPTION_KEY), iv);
  return Buffer.concat([cipher.update(buffer), cipher.final()]);
};

export const saveEncryptedFile = (buffer: any, filePath: any) => {
    if(!buffer) return;
  // @ts-ignore
    writeFileSync(filePath, encrypt_file(buffer));
};
export const saveFile = (buffer: any, filePath: any) => {
  writeFileSync(filePath, buffer);
};

export const decrypt_file = (buffer: any) => {
  try {
      if(!secretManagerClass) return;

    let iv = Buffer.from(secretManagerClass.IV_STRING);
      let decipher = crypto.createDecipheriv(algorithm, Buffer.from(secretManagerClass.ENCRYPTION_KEY), iv);
      let decrypted = decipher.update(buffer);
      decrypted = Buffer.concat([decrypted, decipher.final()]);
      return decrypted;
  } catch (error) {
    return buffer;
  }
};
