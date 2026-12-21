"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const otplib_1 = require("otplib");
const crypto_service_js_1 = require("../services/crypto.service.js");
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('🌱 Инициализация демонстрационных данных ООО «Агроноут»...');
    // Clear existing data
    await prisma.pinnedMessage.deleteMany();
    await prisma.messageReceipt.deleteMany();
    await prisma.attachment.deleteMany();
    await prisma.message.deleteMany();
    await prisma.chatMember.deleteMany();
    await prisma.chat.deleteMany();
    await prisma.user.deleteMany();
    const defaultPassword = await bcryptjs_1.default.hash('agronout2026', 10);
    // Generate deterministic/standard TOTP secrets
    const usersData = [
        {
            email: 'ceo@agronout.ru',
            password: defaultPassword,
            fullName: 'Иванов Алексей Сергеевич',
            position: 'Генеральный директор',
            role: 'Администратор',
            avatarUrl: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=250&q=80',
            twoFactorSecret: otplib_1.authenticator.generateSecret(),
            isTwoFactorEnabled: true,
        },
        {
            email: 'agronomist@agronout.ru',
            password: defaultPassword,
            fullName: 'Смирнова Елена Николаевна',
            position: 'Главный агроном-эксперт',
            role: 'Руководитель',
            avatarUrl: null, // Без фото — тестирует круг с инициалами «СЕ»
            twoFactorSecret: otplib_1.authenticator.generateSecret(),
            isTwoFactorEnabled: true,
        },
        {
            email: 'dev@agronout.ru',
            password: defaultPassword,
            fullName: 'Петров Дмитрий Александрович',
            position: 'Ведущий разработчик True Fields AI',
            role: 'Сотрудник',
            avatarUrl: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=250&q=80',
            twoFactorSecret: otplib_1.authenticator.generateSecret(),
            isTwoFactorEnabled: true,
        },
        {
            email: 'gis@agronout.ru',
            password: defaultPassword,
            fullName: 'Васильева Ольга Михайловна',
            position: 'Руководитель отдела картографии и ГИС',
            role: 'Руководитель',
            avatarUrl: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=250&q=80',
            twoFactorSecret: otplib_1.authenticator.generateSecret(),
            isTwoFactorEnabled: true,
        },
        {
            email: 'soil@agronout.ru',
            password: defaultPassword,
            fullName: 'Соколов Михаил Викторович',
            position: 'Специалист по почвоведению и агрохимии',
            role: 'Сотрудник',
            avatarUrl: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=250&q=80',
            twoFactorSecret: otplib_1.authenticator.generateSecret(),
            isTwoFactorEnabled: true,
        },
        {
            email: 'goncharov@agronout.ru',
            password: defaultPassword,
            fullName: 'Гончаров Андрей Павлович',
            position: 'Почвовед-исследователь',
            role: 'Сотрудник',
            avatarUrl: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=250&q=80',
            twoFactorSecret: otplib_1.authenticator.generateSecret(),
            isTwoFactorEnabled: true,
        },
    ];
    const createdUsers = {};
    for (const u of usersData) {
        const user = await prisma.user.create({ data: u });
        createdUsers[u.email] = user;
        console.log(`👤 Создан сотрудник: ${user.fullName} (${user.email})`);
    }
    // 1. General Corporate Group Chat
    const generalChat = await prisma.chat.create({
        data: {
            name: 'ООО Агроноут — Общий канал',
            description: 'Главный корпоративный канал для новостей, объявлений и координации проектов',
            isGroup: true,
            isConfidential: false,
            members: {
                create: Object.values(createdUsers).map((u, idx) => ({
                    userId: u.id,
                    role: idx === 0 ? 'ADMIN' : 'MEMBER',
                })),
            },
        },
    });
    // Messages in General Chat
    const m1 = await prisma.message.create({
        data: {
            chatId: generalChat.id,
            senderId: createdUsers['ceo@agronout.ru'].id,
            content: 'Коллеги, приветствую! Мы успешно запустили обновление платформы «Точные поля» для нового агросезона. Просьба всем отделам сверить планы интеграции.',
        },
    });
    const m2 = await prisma.message.create({
        data: {
            chatId: generalChat.id,
            senderId: createdUsers['dev@agronout.ru'].id,
            replyToId: m1.id,
            content: 'Нейросетевая модель True Fields для сегментации зон плодородия обучена на новых спектральных снимках Sentinel-2. Скорость расчетов выросла на 40%!',
        },
    });
    const m3 = await prisma.message.create({
        data: {
            chatId: generalChat.id,
            senderId: createdUsers['agronomist@agronout.ru'].id,
            content: 'Отличные новости! Хозяйства Черноземья уже запрашивают дифференцированные карты внесения азотных удобрений.',
        },
    });
    // Pin m1
    await prisma.pinnedMessage.create({
        data: {
            chatId: generalChat.id,
            messageId: m1.id,
            pinnedById: createdUsers['ceo@agronout.ru'].id,
        },
    });
    // 2. Confidential Chat (AES-256-GCM encrypted)
    const confChat = await prisma.chat.create({
        data: {
            name: 'Почвенные замеры и Кадастр',
            description: 'Закрытый канал обмена коммерческой тайной и сырыми данными полевых обследований',
            isGroup: true,
            isConfidential: true,
            members: {
                create: [
                    { userId: createdUsers['agronomist@agronout.ru'].id, role: 'ADMIN' },
                    { userId: createdUsers['gis@agronout.ru'].id, role: 'MEMBER' },
                    { userId: createdUsers['soil@agronout.ru'].id, role: 'MEMBER' },
                ],
            },
        },
    });
    // Encrypted confidential messages
    const encContent1 = (0, crypto_service_js_1.encryptMessage)('Внимание: загружаю предварительные результаты агрохимического анализа по холдингу «Золотая Нива». Содержание гумуса и фосфора в зоне №3 требует корректировки.');
    const confM1 = await prisma.message.create({
        data: {
            chatId: confChat.id,
            senderId: createdUsers['soil@agronout.ru'].id,
            content: encContent1.content,
            isEncrypted: true,
            iv: encContent1.iv,
            authTag: encContent1.authTag,
        },
    });
    const encContent2 = (0, crypto_service_js_1.encryptMessage)('Принято. Геопривязку контуров полей проверили по высокоточным спутниковым данным. Данные зашифрованы ключом AES-256.');
    await prisma.message.create({
        data: {
            chatId: confChat.id,
            senderId: createdUsers['gis@agronout.ru'].id,
            content: encContent2.content,
            isEncrypted: true,
            iv: encContent2.iv,
            authTag: encContent2.authTag,
            replyToId: confM1.id,
        },
    });
    // 3. Direct Chat (CEO & Agronomist)
    const directChat = await prisma.chat.create({
        data: {
            isGroup: false,
            isConfidential: false,
            members: {
                create: [
                    { userId: createdUsers['ceo@agronout.ru'].id, role: 'MEMBER' },
                    { userId: createdUsers['agronomist@agronout.ru'].id, role: 'MEMBER' },
                ],
            },
        },
    });
    await prisma.message.create({
        data: {
            chatId: directChat.id,
            senderId: createdUsers['ceo@agronout.ru'].id,
            content: 'Елена Николаевна, добрый день! Подготовьте, пожалуйста, сводный отчет по тестовым полигонам для совещания с инвесторами.',
        },
    });
    await prisma.message.create({
        data: {
            chatId: directChat.id,
            senderId: createdUsers['agronomist@agronout.ru'].id,
            content: 'Добрый день, Алексей Сергеевич! Отчет уже формируется в True Fields, через час отправлю файл сюда в чат.',
        },
    });
    console.log('✅ База данных успешно заполнена демонстрационными данными!');
}
main()
    .catch((e) => {
    console.error('Ошибка при заполнении БД:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
