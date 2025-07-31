import crypto from 'crypto';
import { writeFileSync } from 'fs';
import {ensureSecrets, getSecretMangerValueFromRedis, secretManagerClass} from "../config/secretManager";
const algorithm = 'aes-256-cbc';

// async function ensureSecrets() {
//     if (!secretManagerClass) {
//         const encKey = await getSecretMangerValueFromRedis('ENCRYPTION_KEY');
//         const iv = await getSecretMangerValueFromRedis('IV_STRING');
//
//         if (!encKey || !iv) {
//             throw new Error('Encryption secrets not available');
//         }
//         return { encKey, iv };
//     }
//     return null;
// }

// export const encrypt = async (text: any): Promise<string> => {
//     if (!text) return text;
//     text = text.toString();
//
//     const secrets = await ensureSecrets();
//     // Fallback to static secrets if dynamic ones are missing
//     const iv = secrets
//         ? Buffer.from(secrets.iv, 'hex')
//         : Buffer.from(secretManagerClass!.IV_STRING, 'hex');
//
//     const key = secrets
//         ? Buffer.from(secrets.encKey, 'hex')
//         : Buffer.from(secretManagerClass!.ENCRYPTION_KEY, 'hex');
//
//     const cipher = crypto.createCipheriv(algorithm, key, iv);
//     let encrypted = cipher.update(text, 'utf8', 'hex');
//     encrypted += cipher.final('hex');
//     return `${iv.toString('hex')}:${encrypted}`;
// };


// export const encrypt = async (text: any): Promise<string> => {
//     if (!text) return text; // returns as-is if null, undefined, or empty string
//     const plainText = text.toString(); // ensures input is string
//
//     const secrets = await ensureSecrets();
//
//     // Fallback to static secrets if dynamic ones are missing
//     const iv = secrets
//         ? Buffer.from(secrets.iv, 'base64')
//         : Buffer.from(secretManagerClass!.IV_STRING, 'base64');
//
//     const key = secrets
//         ? Buffer.from(secrets.encKey, 'base64')
//         : Buffer.from(secretManagerClass!.ENCRYPTION_KEY, 'base64');
//
//     const cipher = crypto.createCipheriv(algorithm, key, iv);
//
//     let encrypted = cipher.update(plainText, 'utf8', 'base64');
//     encrypted += cipher.final('base64');
//
//     return `${iv.toString('base64')}:${encrypted}`;
// };
//
// export const decrypt = async (text: any): Promise<string> => {
//     if (!text) return text;
//
//     try {
//         const secrets = await ensureSecrets();
//         const textParts = text.split(':');
//         if (textParts.length < 2) return text;
//
//         const iv = Buffer.from(textParts.shift()!, 'hex');
//         const encryptedText = textParts.join(':');
//         const key = secrets ? Buffer.from(secrets.encKey) : Buffer.from(secretManagerClass!.ENCRYPTION_KEY);
//
//         const decipher = crypto.createDecipheriv(algorithm, key, iv);
//         let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
//         decrypted += decipher.final('utf8');
//         return decrypted;
//     } catch (error) {
//         console.error('Decryption failed:', error);
//         return text;
//     }
// };

export const encrypt = (text: any) => {
    if (!text) return text;
    console.log('secretManagerClass>>>',secretManagerClass)

    text = text.toString();



    let iv = Buffer.from(secretManagerClass!.IV_STRING);
    let cipher = crypto.createCipheriv(algorithm, Buffer.from(secretManagerClass!.ENCRYPTION_KEY), iv);
    let encrypted = cipher.update(text);

    encrypted = Buffer.concat([encrypted, cipher.final()]);
    return iv.toString('hex') + ':' + encrypted.toString('hex');
};

export const decrypt =(text: any) => {
    if (!text) return text;

    // Backward compatibilty
    // If a non-encrypted string is being decrypted, function throws an error
    // In that case, we simply want to return the string
    try {
        let textParts = text.split(':');
        let iv = Buffer.from(textParts.shift(), 'hex');
        let encryptedText = Buffer.from(textParts.join(':'), 'hex');
        let decipher = crypto.createDecipheriv(algorithm, Buffer.from(secretManagerClass!.ENCRYPTION_KEY), iv);
        let decrypted = decipher.update(encryptedText);

        decrypted = Buffer.concat([decrypted, decipher.final()]);
        return decrypted.toString();
    } catch (error) {
        return text;
    }
};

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
