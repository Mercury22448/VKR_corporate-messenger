import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ensure 32-byte key for AES-256
const rawKey = process.env.ENCRYPTION_KEY || 'agronout_default_32byte_aes_key_secure_2026';
const KEY = crypto.createHash('sha256').update(rawKey).digest(); // Exactly 32 bytes

export interface EncryptionResult {
  content: string; // Hex or base64 ciphertext
  iv: string;      // Hex IV
  authTag: string; // Hex auth tag
}

/**
 * Encrypt plaintext using AES-256-GCM
 */
export function encryptMessage(text: string): EncryptionResult {
  const iv = crypto.randomBytes(12); // Standard 96-bit IV for GCM
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);

  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');

  const authTag = cipher.getAuthTag();

  return {
    content: encrypted,
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
  };
}

/**
 * Decrypt ciphertext using AES-256-GCM
 */
export function decryptMessage(encryptedHex: string, ivHex: string, authTagHex: string): string {
  try {
    const iv = Buffer.from(ivHex, 'hex');
    const authTag = Buffer.from(authTagHex, 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
    decrypted += decipher.final('utf8');
    return decrypted;
  } catch (err) {
    console.error('Decryption failed:', err);
    return '[Зашифрованное сообщение недоступно]';
  }
}
