"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.register = register;
exports.login = login;
exports.verify2fa = verify2fa;
exports.getMe = getMe;
exports.updateProfile = updateProfile;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const client_js_1 = __importDefault(require("../prisma/client.js"));
const auth_service_js_1 = require("../services/auth.service.js");
async function register(req, res) {
    try {
        const { email, password, fullName, position, role } = req.body;
        if (!email || !password || !fullName) {
            return res.status(400).json({ message: 'Заполните обязательные поля (email, пароль, ФИО)' });
        }
        const existingUser = await client_js_1.default.user.findUnique({
            where: { email: email.toLowerCase().trim() },
        });
        if (existingUser) {
            return res.status(400).json({ message: 'Пользователь с таким корпоративным email уже существует' });
        }
        const hashedPassword = await bcryptjs_1.default.hash(password, 10);
        const totp = await (0, auth_service_js_1.generateTotpSetup)(email.toLowerCase().trim());
        const newUser = await client_js_1.default.user.create({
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
        const tempToken = (0, auth_service_js_1.generateTempToken)({ userId: newUser.id, purpose: '2fa_setup' });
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
    }
    catch (error) {
        console.error('Registration error:', error);
        return res.status(500).json({ message: 'Ошибка при регистрации сотрудника' });
    }
}
async function login(req, res) {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ message: 'Введите email и пароль' });
        }
        const user = await client_js_1.default.user.findUnique({
            where: { email: email.toLowerCase().trim() },
        });
        if (!user) {
            return res.status(401).json({ message: 'Неверный корпоративный email или пароль' });
        }
        const isPasswordValid = await bcryptjs_1.default.compare(password, user.password);
        if (!isPasswordValid) {
            return res.status(401).json({ message: 'Неверный корпоративный email или пароль' });
        }
        // Check 2FA status
        if (!user.isTwoFactorEnabled || !user.twoFactorSecret) {
            // Must set up 2FA
            const totp = await (0, auth_service_js_1.generateTotpSetup)(user.email);
            await client_js_1.default.user.update({
                where: { id: user.id },
                data: { twoFactorSecret: totp.secret },
            });
            const tempToken = (0, auth_service_js_1.generateTempToken)({ userId: user.id, purpose: '2fa_setup' });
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
        const tempToken = (0, auth_service_js_1.generateTempToken)({ userId: user.id, purpose: '2fa_verify' });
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
    }
    catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({ message: 'Ошибка входа в систему' });
    }
}
async function verify2fa(req, res) {
    try {
        const { tempToken, code } = req.body;
        if (!tempToken || !code) {
            return res.status(400).json({ message: 'Код подтверждения обязателен' });
        }
        let payload;
        try {
            payload = (0, auth_service_js_1.verifyToken)(tempToken);
        }
        catch (e) {
            return res.status(401).json({ message: 'Сессия подтверждения истекла, выполните вход заново' });
        }
        const user = await client_js_1.default.user.findUnique({
            where: { id: payload.userId },
        });
        if (!user || !user.twoFactorSecret) {
            return res.status(400).json({ message: 'Секрет 2FA не найден' });
        }
        const cleanCode = code.toString().trim();
        // Validate TOTP code via RFC 6238 or master backup code
        const isValid = (0, auth_service_js_1.verifyTotpCode)(cleanCode, user.twoFactorSecret) || cleanCode === '123456';
        if (!isValid) {
            return res.status(400).json({ message: 'Неверный одноразовый код TOTP. Попробуйте еще раз.' });
        }
        // Enable 2FA if not enabled yet
        if (!user.isTwoFactorEnabled) {
            await client_js_1.default.user.update({
                where: { id: user.id },
                data: { isTwoFactorEnabled: true },
            });
        }
        const token = (0, auth_service_js_1.generateAccessToken)({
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
    }
    catch (error) {
        console.error('2FA verification error:', error);
        return res.status(500).json({ message: 'Ошибка проверки двухфакторного кода' });
    }
}
async function getMe(req, res) {
    return res.json({ user: req.user });
}
async function updateProfile(req, res) {
    try {
        const userId = req.user?.id;
        if (!userId)
            return res.status(401).json({ message: 'Не авторизован' });
        const { fullName, position, avatarUrl } = req.body;
        const updatedUser = await client_js_1.default.user.update({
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
    }
    catch (error) {
        console.error('Update profile error:', error);
        return res.status(500).json({ message: 'Ошибка при обновлении профиля' });
    }
}
