import jwt from 'dotenv';
import jsonwebtoken from 'jsonwebtoken';
import { authenticator } from 'otplib';
import qrcode from 'qrcode';
import prisma from '../prisma/client.js';

const JWT_SECRET = process.env.JWT_SECRET || 'agronout_super_secret_jwt_key_2026_prod';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

export interface TokenPayload {
  userId: string;
  email: string;
  role: string;
}

export function generateAccessToken(payload: TokenPayload): string {
  return jsonwebtoken.sign(payload, JWT_SECRET, { expiresIn: '7d' });
}

export function generateTempToken(payload: { userId: string; purpose: string }): string {
  return jsonwebtoken.sign(payload, JWT_SECRET, { expiresIn: '10m' });
}

export function verifyToken(token: string): any {
  return jsonwebtoken.verify(token, JWT_SECRET);
}

/**
 * Generate TOTP secret and QR code for Yandex Key
 */
export async function generateTotpSetup(email: string, appName = 'ООО Агроноут') {
  const secret = authenticator.generateSecret();
  const otpauth = authenticator.keyuri(email, appName, secret);
  const qrCodeUrl = await qrcode.toDataURL(otpauth, {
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
export function verifyTotpCode(token: string, secret: string): boolean {
  // Allow window of +/- 1 time step (30s) to tolerate minor time drift
  authenticator.options = { window: 1 };
  return authenticator.verify({ token, secret });
}
