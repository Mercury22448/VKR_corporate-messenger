"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAuth = requireAuth;
const auth_service_js_1 = require("../services/auth.service.js");
const client_js_1 = __importDefault(require("../prisma/client.js"));
async function requireAuth(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ message: 'Требуется авторизация' });
        }
        const token = authHeader.split(' ')[1];
        const payload = (0, auth_service_js_1.verifyToken)(token);
        const user = await client_js_1.default.user.findUnique({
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
    }
    catch (error) {
        return res.status(401).json({ message: 'Недействительный или истекший токен сессии' });
    }
}
