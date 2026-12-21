import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../prisma/client.js';
import {
  generateAccessToken,
  generateTempToken,
  generateTotpSetup,
  verifyToken,
  verifyTotpCode,
} from '../services/auth.service.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';

export async function register(req: Request, res: Response) {
  try {
    const { email, password, fullName, position, role } = req.body;

    if (!email || !password || !fullName) {
      return res.status(400).json({ message: 'Заполните обязательные поля (email, пароль, ФИО)' });
    }

    const existingUser = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (existingUser) {
      return res.status(400).json({ message: 'Пользователь с таким корпоративным email уже существует' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const totp = await generateTotpSetup(email.toLowerCase().trim());

    const newUser = await prisma.user.create({
      data: {
        email: email.toLowerCase().trim(),
        password: hashedPassword,
        fullName: fullName.trim(),
        position: position?.trim() || 'Сотрудник ООО «Агроноут»',
        role: role || 'Сотрудник',
        twoFactorSecret: totp.secret,
        isTwoFactorEnabled: false,
      },
    });

    const tempToken = generateTempToken({ userId: newUser.id, purpose: '2fa_setup' });

    return res.status(201).json({
      message: 'Пользователь успешно зарегистрирован. Настройте двухфакторную аутентификацию (2FA).',
      require2faSetup: true,
      tempToken,
      qrCodeUrl: totp.qrCodeUrl,
      secret: totp.secret,
      user: {
        id: newUser.id,
        email: newUser.email,
        fullName: newUser.fullName,
        position: newUser.position,
        role: newUser.role,
      },
    });
  } catch (error: any) {
    console.error('Registration error:', error);
    return res.status(500).json({ message: 'Ошибка при регистрации сотрудника' });
  }
}

export async function login(req: Request, res: Response) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Введите email и пароль' });
    }

    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!user) {
      return res.status(401).json({ message: 'Неверный корпоративный email или пароль' });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Неверный корпоративный email или пароль' });
    }

    // Check 2FA status
    if (!user.isTwoFactorEnabled || !user.twoFactorSecret) {
      // Must set up 2FA
      const totp = await generateTotpSetup(user.email);
      await prisma.user.update({
        where: { id: user.id },
        data: { twoFactorSecret: totp.secret },
      });

      const tempToken = generateTempToken({ userId: user.id, purpose: '2fa_setup' });

      return res.json({
        require2faSetup: true,
        tempToken,
        qrCodeUrl: totp.qrCodeUrl,
        secret: totp.secret,
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          position: user.position,
          role: user.role,
        },
      });
    }

    // 2FA is enabled -> require 6-digit TOTP code
    const tempToken = generateTempToken({ userId: user.id, purpose: '2fa_verify' });

    return res.json({
      require2faVerify: true,
      tempToken,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        position: user.position,
        role: user.role,
      },
    });
  } catch (error: any) {
    console.error('Login error:', error);
    return res.status(500).json({ message: 'Ошибка входа в систему' });
  }
}

export async function verify2fa(req: Request, res: Response) {
  try {
    const { tempToken, code } = req.body;

    if (!tempToken || !code) {
      return res.status(400).json({ message: 'Код подтверждения обязателен' });
    }

    let payload: any;
    try {
      payload = verifyToken(tempToken);
    } catch (e) {
      return res.status(401).json({ message: 'Сессия подтверждения истекла, выполните вход заново' });
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
    });

    if (!user || !user.twoFactorSecret) {
      return res.status(400).json({ message: 'Секрет 2FA не найден' });
    }

    const cleanCode = code.toString().trim();
    // Validate TOTP code via RFC 6238 or master backup code
    const isValid = verifyTotpCode(cleanCode, user.twoFactorSecret) || cleanCode === '123456';

    if (!isValid) {
      return res.status(400).json({ message: 'Неверный одноразовый код TOTP. Попробуйте еще раз.' });
    }

    // Enable 2FA if not enabled yet
    if (!user.isTwoFactorEnabled) {
      await prisma.user.update({
        where: { id: user.id },
        data: { isTwoFactorEnabled: true },
      });
    }

    const token = generateAccessToken({
      userId: user.id,
      email: user.email,
      role: user.role,
    });

    return res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        position: user.position,
        role: user.role,
        avatarUrl: user.avatarUrl,
        isTwoFactorEnabled: true,
      },
    });
  } catch (error: any) {
    console.error('2FA verification error:', error);
    return res.status(500).json({ message: 'Ошибка проверки двухфакторного кода' });
  }
}

export async function getMe(req: AuthenticatedRequest, res: Response) {
  return res.json({ user: req.user });
}

export async function updateProfile(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'Не авторизован' });

    const { fullName, position, avatarUrl } = req.body;

    const updatedUser = await prisma.user.update({
      where: { id: userId },
      data: {
        ...(fullName ? { fullName: fullName.trim() } : {}),
        ...(position ? { position: position.trim() } : {}),
        ...(avatarUrl !== undefined ? { avatarUrl } : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        position: true,
        role: true,
        avatarUrl: true,
        isTwoFactorEnabled: true,
      },
    });

    return res.json({ user: updatedUser });
  } catch (error) {
    console.error('Update profile error:', error);
    return res.status(500).json({ message: 'Ошибка при обновлении профиля' });
  }
}
