import crypto from 'crypto';
import { env } from '../env.js';

// Get or generate key
const ENV_KEY = env.KB_ENCRYPTION_KEY;
const ENCRYPTION_KEY = ENV_KEY || crypto.randomBytes(32).toString('hex');

if (!ENV_KEY) {
    console.warn('⚠️  Using auto-generated encryption key. Set KB_ENCRYPTION_KEY in .env for persistence');
}

export class EncryptionService {
    private key: Buffer;

    constructor() {
        // Ensure key is 32 bytes
        try {
            const tempKey = Buffer.from(ENCRYPTION_KEY, 'hex');
            if (tempKey.length >= 32) {
                this.key = tempKey.slice(0, 32);
            } else {
                this.key = Buffer.concat([tempKey, Buffer.alloc(32 - tempKey.length)]);
            }
        } catch (e) {
            console.error('Invalid encryption key format, generating new one');
            this.key = crypto.randomBytes(32);
        }
    }

    encrypt(text: string): string {
        try {
            const iv = crypto.randomBytes(16);
            const cipher = crypto.createCipheriv('aes-256-gcm', this.key, iv);
            let encrypted = cipher.update(text, 'utf8', 'hex');
            encrypted += cipher.final('hex');
            const authTag = cipher.getAuthTag();
            return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted}`;
        } catch (error) {
            console.error('Encryption error:', error);
            throw new Error(`Failed to encrypt: ${error}`);
        }
    }

    decrypt(encryptedText: string): string {
        try {
            const parts = encryptedText.split(':');
            if (parts.length !== 3) {
                throw new Error('Invalid encrypted text format');
            }

            const [ivHex, authTagHex, encrypted] = parts as [string, string, string];
            const iv = Buffer.from(ivHex, 'hex');
            const authTag = Buffer.from(authTagHex, 'hex');
            const decipher = crypto.createDecipheriv('aes-256-gcm', this.key, iv);
            decipher.setAuthTag(authTag);

            // FIX: Initialize decrypted as empty string, then concatenate Buffer results
            let decrypted: string = '';
            decrypted += decipher.update(encrypted, 'hex', 'utf8');
            decrypted += decipher.final('utf8');

            return decrypted;
        } catch (error) {
            console.error('Decryption error:', error);
            throw new Error(`Failed to decrypt: ${error}`);
        }
    }
}

export const encryptionService = new EncryptionService();