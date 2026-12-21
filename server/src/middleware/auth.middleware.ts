import { Request, Response, NextFunction } from 'express';
import { verifyToken } from '../services/auth.service.js';
import prisma from '../prisma/client.js';

export interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    fullName: string;
    position: string;
    role: string;
    avatarUrl: string | null;
  };
}

export async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Требуется авторизация' });
    }

    const token = authHeader.split(' ')[1];
    const payload = verifyToken(token) as { userId: string };

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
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

    if (!user) {
      return res.status(401).json({ message: 'Пользователь не найден' });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Недействительный или истекший токен сессии' });
  }
}
