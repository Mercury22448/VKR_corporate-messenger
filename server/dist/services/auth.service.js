"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateAccessToken = generateAccessToken;
exports.generateTempToken = generateTempToken;
exports.verifyToken = verifyToken;
exports.generateTotpSetup = generateTotpSetup;
exports.verifyTotpCode = verifyTotpCode;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const otplib_1 = require("otplib");
const qrcode_1 = __importDefault(require("qrcode"));
const JWT_SECRET = process.env.JWT_SECRET || 'agronout_super_secret_jwt_key_2026_prod';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';
function generateAccessToken(payload) {
    return jsonwebtoken_1.default.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}
function generateTempToken(payload) {
    return jsonwebtoken_1.default.sign(payload, JWT_SECRET, { expiresIn: '10m' });
}
function verifyToken(token) {
    return jsonwebtoken_1.default.verify(token, JWT_SECRET);
}
/**
 * Generate TOTP secret and QR code for Yandex Key
 */
async function generateTotpSetup(email, appName = 'ООО Агроноут') {
    const secret = otplib_1.authenticator.generateSecret();
    const otpauth = otplib_1.authenticator.keyuri(email, appName, secret);
    const qrCodeUrl = await qrcode_1.default.toDataURL(otpauth, {
        width: 260,
        margin: 2,
        color: {
            dark: '#15803d',
            light: '#ffffff',
        },
    });
    return { secret, otpauth, qrCodeUrl };
}
/**
 * Verify TOTP 6-digit code
 */
function verifyTotpCode(token, secret) {
    // Allow window of +/- 1 time step (30s) to tolerate minor time drift
    otplib_1.authenticator.options = { window: 1 };
    return otplib_1.authenticator.verify({ token, secret });
}
