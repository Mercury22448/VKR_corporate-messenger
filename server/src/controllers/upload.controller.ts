import { Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import prisma from '../prisma/client.js';

const uploadDir = path.resolve(process.env.UPLOAD_DIR || './uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    const uniqueId = crypto.randomBytes(8).toString('hex');
    const safeBase = path.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_\-\u0400-\u04FF]/g, '_');
    cb(null, `${Date.now()}_${uniqueId}_${safeBase}${ext}`);
  },
});

export const uploadMiddleware = multer({
  storage,
  limits: {
    fileSize: 100 * 1024 * 1024, // 100 MB max file size
  },
});

function getFileType(mimetype: string): 'image' | 'video' | 'document' {
  if (mimetype.startsWith('image/')) return 'image';
  if (mimetype.startsWith('video/')) return 'video';
  return 'document';
}

export async function uploadFiles(req: AuthenticatedRequest, res: Response) {
  try {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      return res.status(400).json({ message: 'Файлы не загружены' });
    }

    const uploaded = files.map((file) => {
      const fileType = getFileType(file.mimetype);
      return {
        originalName: Buffer.from(file.originalname, 'latin1').toString('utf8'), // fix UTF-8 filename encoding
        fileName: file.filename,
        filePath: `/uploads/${file.filename}`,
        fileType,
        fileSize: file.size,
        mimeType: file.mimetype,
      };
    });

    return res.json({ files: uploaded });
  } catch (error) {
    console.error('Upload files error:', error);
    return res.status(500).json({ message: 'Ошибка при загрузке файлов' });
  }
}

export async function uploadAvatar(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'Не авторизован' });

    const file = req.file;
    if (!file) {
      return res.status(400).json({ message: 'Файл аватара не предоставлен' });
    }

    const avatarUrl = `/uploads/${file.filename}`;

    const user = await prisma.user.update({
      where: { id: userId },
      data: { avatarUrl },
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

    return res.json({ user, avatarUrl });
  } catch (error) {
    console.error('Upload avatar error:', error);
    return res.status(500).json({ message: 'Ошибка при загрузке аватара' });
  }
}
