"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getUsers = getUsers;
exports.getUserById = getUserById;
const client_js_1 = __importDefault(require("../prisma/client.js"));
async function getUsers(req, res) {
    try {
        const currentUserId = req.user?.id;
        const query = (req.query.q || '').trim().toLowerCase();
        // Fetch all active employees (excluding current user)
        const users = await client_js_1.default.user.findMany({
            where: currentUserId ? { id: { not: currentUserId } } : {},
            select: {
                id: true,
                fullName: true,
                email: true,
                position: true,
                role: true,
                avatarUrl: true,
                lastSeen: true,
            },
            orderBy: { fullName: 'asc' },
        });
        if (!query) {
            return res.json({ users });
        }
        // Case-insensitive Cyrillic search across fullName, position, and email
        const filteredUsers = users.filter((u) => {
            const name = (u.fullName || '').toLowerCase();
            const pos = (u.position || '').toLowerCase();
            const mail = (u.email || '').toLowerCase();
            return name.includes(query) || pos.includes(query) || mail.includes(query);
        });
        return res.json({ users: filteredUsers });
    }
    catch (error) {
        console.error('Get users error:', error);
        return res.status(500).json({ message: 'Ошибка при получении списка сотрудников' });
    }
}
async function getUserById(req, res) {
    try {
        const { id } = req.params;
        const user = await client_js_1.default.user.findUnique({
            where: { id },
            select: {
                id: true,
                fullName: true,
                email: true,
                position: true,
                role: true,
                avatarUrl: true,
                lastSeen: true,
            },
        });
        if (!user) {
            return res.status(404).json({ message: 'Сотрудник не найден' });
        }
        return res.json({ user });
    }
    catch (error) {
        console.error('Get user by id error:', error);
        return res.status(500).json({ message: 'Ошибка при получении профиля' });
    }
}
