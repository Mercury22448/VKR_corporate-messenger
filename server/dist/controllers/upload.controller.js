"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.uploadMiddleware = void 0;
exports.uploadFiles = uploadFiles;
exports.uploadAvatar = uploadAvatar;
const multer_1 = __importDefault(require("multer"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const crypto_1 = __importDefault(require("crypto"));
const client_js_1 = __importDefault(require("../prisma/client.js"));
const uploadDir = path_1.default.resolve(process.env.UPLOAD_DIR || './uploads');
if (!fs_1.default.existsSync(uploadDir)) {
    fs_1.default.mkdirSync(uploadDir, { recursive: true });
}
const storage = multer_1.default.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, uploadDir);
    },
    filename: (_req, file, cb) => {
        const ext = path_1.default.extname(file.originalname);
        const uniqueId = crypto_1.default.randomBytes(8).toString('hex');
        const safeBase = path_1.default.basename(file.originalname, ext).replace(/[^a-zA-Z0-9_\-\u0400-\u04FF]/g, '_');
        cb(null, `${Date.now()}_${uniqueId}_${safeBase}${ext}`);
    },
});
exports.uploadMiddleware = (0, multer_1.default)({
    storage,
    limits: {
        fileSize: 100 * 1024 * 1024, // 100 MB max file size
    },
});
function getFileType(mimetype) {
    if (mimetype.startsWith('image/'))
        return 'image';
    if (mimetype.startsWith('video/'))
        return 'video';
    return 'document';
}
async function uploadFiles(req, res) {
    try {
        const files = req.files;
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
    }
    catch (error) {
        console.error('Upload files error:', error);
        return res.status(500).json({ message: 'Ошибка при загрузке файлов' });
    }
}
async function uploadAvatar(req, res) {
    try {
        const userId = req.user?.id;
        if (!userId)
            return res.status(401).json({ message: 'Не авторизован' });
        const file = req.file;
        if (!file) {
            return res.status(400).json({ message: 'Файл аватара не предоставлен' });
        }
        const avatarUrl = `/uploads/${file.filename}`;
        const user = await client_js_1.default.user.update({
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
    }
    catch (error) {
        console.error('Upload avatar error:', error);
        return res.status(500).json({ message: 'Ошибка при загрузке аватара' });
    }
}
