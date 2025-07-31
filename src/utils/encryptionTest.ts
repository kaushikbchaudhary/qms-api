// src/utils/encryptionTest.ts
import {encryptSync, decryptSync, encrypt, decrypt} from './cipher';
import {ensureSecrets} from "../config/secretManager";


const testValues = [
    'Super',
    'Admin',
    '+1234567890',
    '+1',
    'Admin Organization',
    'kaushikchaudhary730@gmail.com'
];

console.log('Testing encryption/decryption:');
(async () => {
    const secrets = await ensureSecrets();
    const encrypted = await encrypt(testValues[0]);
    console.log('_________________')
    console.log(encrypted);
    for (const value of testValues) {
        try {
            const encrypted = await encrypt(value);
            const decrypted = await decrypt(encrypted);
            console.log(`Original: ${value}`);
            console.log(`Encrypted: ${encrypted}`);
            console.log(`Decrypted: ${decrypted}`);
            console.log('---');
        } catch (error) {
            console.error(`Failed to process "${value}":`, error);
        }
    }
})();
