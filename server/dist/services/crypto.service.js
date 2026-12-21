"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.encryptMessage = encryptMessage;
exports.decryptMessage = decryptMessage;
const crypto_1 = __importDefault(require("crypto"));
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
// Ensure 32-byte key for AES-256
const rawKey = process.env.ENCRYPTION_KEY || 'agronout_default_32byte_aes_key_secure_2026';
const KEY = crypto_1.default.createHash('sha256').update(rawKey).digest(); // Exactly 32 bytes
/**
 * Encrypt plaintext using AES-256-GCM
 */
function encryptMessage(text) {
    const iv = crypto_1.default.randomBytes(12); // Standard 96-bit IV for GCM
    const cipher = crypto_1.default.createCipheriv('aes-256-gcm', KEY, iv);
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
function decryptMessage(encryptedHex, ivHex, authTagHex) {
    try {
        const iv = Buffer.from(ivHex, 'hex');
        const authTag = Buffer.from(authTagHex, 'hex');
        const decipher = crypto_1.default.createDecipheriv('aes-256-gcm', KEY, iv);
        decipher.setAuthTag(authTag);
        let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        return decrypted;
    }
    catch (err) {
        console.error('Decryption failed:', err);
        return '[Зашифрованное сообщение недоступно]';
    }
}
