"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getChats = getChats;
exports.createChat = createChat;
exports.getChatById = getChatById;
exports.getChatMessages = getChatMessages;
exports.sendMessage = sendMessage;
exports.editMessage = editMessage;
exports.togglePinMessage = togglePinMessage;
exports.markChatRead = markChatRead;
exports.forwardMessages = forwardMessages;
exports.searchMessages = searchMessages;
const client_js_1 = __importDefault(require("../prisma/client.js"));
const crypto_service_js_1 = require("../services/crypto.service.js");
const socket_service_js_1 = require("../services/socket.service.js");
// Helper to format/decrypt message for authorized user
function formatMessageForClient(msg) {
    let content = msg.content;
    if (msg.isEncrypted && msg.iv && msg.authTag) {
        content = (0, crypto_service_js_1.decryptMessage)(msg.content, msg.iv, msg.authTag);
    }
    // Format replyTo if exists
    let replyTo = null;
    if (msg.replyTo) {
        let replyContent = msg.replyTo.content;
        if (msg.replyTo.isEncrypted && msg.replyTo.iv && msg.replyTo.authTag) {
            replyContent = (0, crypto_service_js_1.decryptMessage)(msg.replyTo.content, msg.replyTo.iv, msg.replyTo.authTag);
        }
        replyTo = {
            ...msg.replyTo,
            content: replyContent,
        };
    }
    return {
        ...msg,
        content,
        replyTo,
    };
}
async function getChats(req, res) {
    try {
        const userId = req.user?.id;
        if (!userId)
            return res.status(401).json({ message: 'Не авторизован' });
        const memberships = await client_js_1.default.chatMember.findMany({
            where: { userId },
            include: {
                chat: {
                    include: {
                        members: {
                            include: {
                                user: {
                                    select: {
                                        id: true,
                                        fullName: true,
                                        position: true,
                                        role: true,
                                        avatarUrl: true,
                                        lastSeen: true,
                                    },
                                },
                            },
                        },
                        messages: {
                            orderBy: { createdAt: 'desc' },
                            take: 1,
                            include: {
                                sender: {
                                    select: { id: true, fullName: true },
                                },
                                attachments: true,
                                receipts: true,
                            },
                        },
                    },
                },
            },
            orderBy: { chat: { updatedAt: 'desc' } },
        });
        const chats = await Promise.all(memberships.map(async (m) => {
            const chat = m.chat;
            const lastMsgRaw = chat.messages[0] || null;
            let lastMessage = null;
            if (lastMsgRaw) {
                lastMessage = formatMessageForClient(lastMsgRaw);
            }
            // Count unread messages
            const unreadCount = await client_js_1.default.messageReceipt.count({
                where: {
                    userId,
                    message: { chatId: chat.id },
                    status: { not: 'READ' },
                },
            });
            // Determine title and avatar for direct chats
            let otherUser = null;
            let displayName = chat.name;
            let displayAvatar = chat.avatarUrl;
            if (!chat.isGroup) {
                const otherMember = chat.members.find((member) => member.userId !== userId);
                if (otherMember) {
                    otherUser = {
                        ...otherMember.user,
                        isOnline: socket_service_js_1.socketManager.isUserOnline(otherMember.user.id),
                    };
                    displayName = otherMember.user.fullName;
                    displayAvatar = otherMember.user.avatarUrl;
                }
            }
            const membersWithOnline = chat.members.map((mem) => ({
                ...mem,
                user: {
                    ...mem.user,
                    isOnline: socket_service_js_1.socketManager.isUserOnline(mem.user.id),
                },
            }));
            return {
                id: chat.id,
                name: displayName,
                description: chat.description,
                avatarUrl: displayAvatar,
                isGroup: chat.isGroup,
                isConfidential: chat.isConfidential,
                createdAt: chat.createdAt,
                updatedAt: chat.updatedAt,
                members: membersWithOnline,
                lastMessage,
                unreadCount,
                otherUser,
            };
        }));
        return res.json({ chats });
    }
    catch (error) {
        console.error('Get chats error:', error);
        return res.status(500).json({ message: 'Ошибка при получении списка чатов' });
    }
}
async function createChat(req, res) {
    try {
        const currentUserId = req.user?.id;
        if (!currentUserId)
            return res.status(401).json({ message: 'Не авторизован' });
        const { name, participantIds, isGroup, isConfidential, description } = req.body;
        if (!participantIds || !Array.isArray(participantIds) || participantIds.length === 0) {
            return res.status(400).json({ message: 'Выберите участников чата' });
        }
        const allMemberIds = Array.from(new Set([currentUserId, ...participantIds]));
        // If 1-on-1 chat and same confidentiality, check if already exists
        if (!isGroup && allMemberIds.length === 2) {
            const otherUserId = allMemberIds.find((id) => id !== currentUserId);
            const existingDirectChat = await client_js_1.default.chat.findFirst({
                where: {
                    isGroup: false,
                    isConfidential: Boolean(isConfidential),
                    AND: [
                        { members: { some: { userId: currentUserId } } },
                        { members: { some: { userId: otherUserId } } },
                    ],
                },
                include: {
                    members: {
                        include: {
                            user: {
                                select: {
                                    id: true,
                                    fullName: true,
                                    position: true,
                                    role: true,
                                    avatarUrl: true,
                                    lastSeen: true,
                                },
                            },
                        },
                    },
                },
            });
            if (existingDirectChat) {
                return res.json({ chat: existingDirectChat, existing: true });
            }
        }
        // Create new chat
        const newChat = await client_js_1.default.chat.create({
            data: {
                name: isGroup ? (name?.trim() || 'Групповой чат') : null,
                description: description?.trim() || null,
                isGroup: Boolean(isGroup),
                isConfidential: Boolean(isConfidential),
                members: {
                    create: allMemberIds.map((userId) => ({
                        userId,
                        role: userId === currentUserId ? 'ADMIN' : 'MEMBER',
                    })),
                },
            },
            include: {
                members: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                fullName: true,
                                position: true,
                                role: true,
                                avatarUrl: true,
                                lastSeen: true,
                            },
                        },
                    },
                },
            },
        });
        socket_service_js_1.socketManager.notifyNewChat(allMemberIds, newChat);
        return res.status(201).json({ chat: newChat });
    }
    catch (error) {
        console.error('Create chat error:', error);
        return res.status(500).json({ message: 'Ошибка при создании чата' });
    }
}
async function getChatById(req, res) {
    try {
        const userId = req.user?.id;
        const { id } = req.params;
        const member = await client_js_1.default.chatMember.findFirst({
            where: { chatId: id, userId },
        });
        if (!member) {
            return res.status(403).json({ message: 'У вас нет доступа к этому чату' });
        }
        const chat = await client_js_1.default.chat.findUnique({
            where: { id },
            include: {
                members: {
                    include: {
                        user: {
                            select: {
                                id: true,
                                fullName: true,
                                position: true,
                                role: true,
                                avatarUrl: true,
                                lastSeen: true,
                            },
                        },
                    },
                },
                pinnedMessages: {
                    include: {
                        message: {
                            include: {
                                sender: { select: { id: true, fullName: true } },
                                attachments: true,
                            },
                        },
                        pinnedBy: { select: { id: true, fullName: true } },
                    },
                },
            },
        });
        if (!chat)
            return res.status(404).json({ message: 'Чат не найден' });
        // Decrypt pinned messages if needed
        const decryptedPinned = chat.pinnedMessages.map((p) => ({
            ...p,
            message: formatMessageForClient(p.message),
        }));
        let displayName = chat.name;
        let displayAvatar = chat.avatarUrl;
        let otherUser = null;
        if (!chat.isGroup) {
            const other = chat.members.find((m) => m.userId !== userId);
            if (other) {
                otherUser = {
                    ...other.user,
                    isOnline: socket_service_js_1.socketManager.isUserOnline(other.user.id),
                };
                displayName = other.user.fullName;
                displayAvatar = other.user.avatarUrl;
            }
        }
        const membersWithOnline = chat.members.map((mem) => ({
            ...mem,
            user: {
                ...mem.user,
                isOnline: socket_service_js_1.socketManager.isUserOnline(mem.user.id),
            },
        }));
        return res.json({
            chat: {
                ...chat,
                name: displayName,
                avatarUrl: displayAvatar,
                members: membersWithOnline,
                pinnedMessages: decryptedPinned,
                otherUser,
            },
        });
    }
    catch (error) {
        console.error('Get chat by id error:', error);
        return res.status(500).json({ message: 'Ошибка при получении чата' });
    }
}
async function getChatMessages(req, res) {
    try {
        const userId = req.user?.id;
        const { id } = req.params;
        const member = await client_js_1.default.chatMember.findFirst({
            where: { chatId: id, userId },
        });
        if (!member) {
            return res.status(403).json({ message: 'У вас нет доступа к этому чату' });
        }
        const messages = await client_js_1.default.message.findMany({
            where: { chatId: id },
            include: {
                sender: {
                    select: {
                        id: true,
                        fullName: true,
                        avatarUrl: true,
                        position: true,
                    },
                },
                replyTo: {
                    include: {
                        sender: {
                            select: { id: true, fullName: true },
                        },
                    },
                },
                attachments: true,
                receipts: {
                    include: {
                        user: { select: { id: true, fullName: true } },
                    },
                },
            },
            orderBy: { createdAt: 'asc' },
        });
        const decryptedMessages = messages.map(formatMessageForClient);
        return res.json({ messages: decryptedMessages });
    }
    catch (error) {
        console.error('Get messages error:', error);
        return res.status(500).json({ message: 'Ошибка при получении сообщений' });
    }
}
async function sendMessage(req, res) {
    try {
        const userId = req.user?.id;
        if (!userId)
            return res.status(401).json({ message: 'Не авторизован' });
        const { id: chatId } = req.params;
        const { content, replyToId, attachments } = req.body;
        if (!content && (!attachments || attachments.length === 0)) {
            return res.status(400).json({ message: 'Сообщение не может быть пустым' });
        }
        const member = await client_js_1.default.chatMember.findFirst({
            where: { chatId, userId },
            include: { chat: { include: { members: true } } },
        });
        if (!member) {
            return res.status(403).json({ message: 'У вас нет доступа к этому чату' });
        }
        const isConfidential = member.chat.isConfidential;
        let finalContent = content || '';
        let isEncrypted = false;
        let iv = null;
        let authTag = null;
        if (isConfidential && finalContent) {
            const enc = (0, crypto_service_js_1.encryptMessage)(finalContent);
            finalContent = enc.content;
            iv = enc.iv;
            authTag = enc.authTag;
            isEncrypted = true;
        }
        // Create message
        const message = await client_js_1.default.message.create({
            data: {
                chatId,
                senderId: userId,
                content: finalContent,
                isEncrypted,
                iv,
                authTag,
                replyToId: replyToId || null,
                attachments: attachments && attachments.length > 0 ? {
                    create: attachments.map((att) => ({
                        originalName: att.originalName,
                        fileName: att.fileName,
                        filePath: att.filePath,
                        fileType: att.fileType,
                        fileSize: att.fileSize,
                        mimeType: att.mimeType,
                    })),
                } : undefined,
            },
            include: {
                sender: {
                    select: {
                        id: true,
                        fullName: true,
                        avatarUrl: true,
                        position: true,
                    },
                },
                replyTo: {
                    include: {
                        sender: { select: { id: true, fullName: true } },
                    },
                },
                attachments: true,
            },
        });
        // Create message receipts for other members
        const otherMembers = member.chat.members.filter((m) => m.userId !== userId);
        if (otherMembers.length > 0) {
            await client_js_1.default.messageReceipt.createMany({
                data: otherMembers.map((m) => ({
                    messageId: message.id,
                    userId: m.userId,
                    status: 'DELIVERED',
                })),
            });
        }
        // Update chat updatedAt
        await client_js_1.default.chat.update({
            where: { id: chatId },
            data: { updatedAt: new Date() },
        });
        // Format for socket and response
        const clientMessage = formatMessageForClient(message);
        const receipts = await client_js_1.default.messageReceipt.findMany({
            where: { messageId: message.id },
        });
        const messageWithReceipts = { ...clientMessage, receipts };
        socket_service_js_1.socketManager.notifyNewMessage(chatId, messageWithReceipts);
        return res.status(201).json({ message: messageWithReceipts });
    }
    catch (error) {
        console.error('Send message error:', error);
        return res.status(500).json({ message: 'Ошибка при отправке сообщения' });
    }
}
async function editMessage(req, res) {
    try {
        const userId = req.user?.id;
        const { id: chatId, messageId } = req.params;
        const { content } = req.body;
        if (!content || !content.trim()) {
            return res.status(400).json({ message: 'Текст сообщения не может быть пустым' });
        }
        const message = await client_js_1.default.message.findUnique({
            where: { id: messageId },
            include: { chat: true },
        });
        if (!message || message.chatId !== chatId) {
            return res.status(404).json({ message: 'Сообщение не найдено' });
        }
        if (message.senderId !== userId) {
            return res.status(403).json({ message: 'Вы можете редактировать только свои сообщения' });
        }
        let finalContent = content.trim();
        let iv = message.iv;
        let authTag = message.authTag;
        if (message.chat.isConfidential) {
            const enc = (0, crypto_service_js_1.encryptMessage)(finalContent);
            finalContent = enc.content;
            iv = enc.iv;
            authTag = enc.authTag;
        }
        const updated = await client_js_1.default.message.update({
            where: { id: messageId },
            data: {
                content: finalContent,
                iv,
                authTag,
                isEdited: true,
            },
            include: {
                sender: {
                    select: { id: true, fullName: true, avatarUrl: true, position: true },
                },
                replyTo: {
                    include: { sender: { select: { id: true, fullName: true } } },
                },
                attachments: true,
                receipts: true,
            },
        });
        const clientMsg = formatMessageForClient(updated);
        socket_service_js_1.socketManager.notifyMessageEdited(chatId, clientMsg);
        return res.json({ message: clientMsg });
    }
    catch (error) {
        console.error('Edit message error:', error);
        return res.status(500).json({ message: 'Ошибка при редактировании сообщения' });
    }
}
async function togglePinMessage(req, res) {
    try {
        const userId = req.user?.id;
        if (!userId)
            return res.status(401).json({ message: 'Не авторизован' });
        const { id: chatId, messageId } = req.params;
        const member = await client_js_1.default.chatMember.findFirst({
            where: { chatId, userId },
        });
        if (!member) {
            return res.status(403).json({ message: 'У вас нет доступа к этому чату' });
        }
        const existingPin = await client_js_1.default.pinnedMessage.findUnique({
            where: {
                chatId_messageId: { chatId, messageId },
            },
        });
        if (existingPin) {
            // Unpin
            await client_js_1.default.pinnedMessage.delete({
                where: { id: existingPin.id },
            });
        }
        else {
            // Pin
            await client_js_1.default.pinnedMessage.create({
                data: {
                    chatId,
                    messageId,
                    pinnedById: userId,
                },
            });
        }
        const currentPins = await client_js_1.default.pinnedMessage.findMany({
            where: { chatId },
            include: {
                message: {
                    include: {
                        sender: { select: { id: true, fullName: true } },
                        attachments: true,
                    },
                },
                pinnedBy: { select: { id: true, fullName: true } },
            },
            orderBy: { pinnedAt: 'desc' },
        });
        const decryptedPins = currentPins.map((p) => ({
            ...p,
            message: formatMessageForClient(p.message),
        }));
        socket_service_js_1.socketManager.notifyPinnedChanged(chatId, decryptedPins);
        return res.json({ pinnedMessages: decryptedPins });
    }
    catch (error) {
        console.error('Toggle pin error:', error);
        return res.status(500).json({ message: 'Ошибка при закреплении сообщения' });
    }
}
async function markChatRead(req, res) {
    try {
        const userId = req.user?.id;
        if (!userId)
            return res.status(401).json({ message: 'Не авторизован' });
        const { id: chatId } = req.params;
        const unreadReceipts = await client_js_1.default.messageReceipt.findMany({
            where: {
                userId,
                message: { chatId },
                status: { not: 'READ' },
            },
            select: { messageId: true },
        });
        if (unreadReceipts.length > 0) {
            const messageIds = unreadReceipts.map((r) => r.messageId);
            await client_js_1.default.messageReceipt.updateMany({
                where: {
                    userId,
                    messageId: { in: messageIds },
                },
                data: {
                    status: 'READ',
                    readAt: new Date(),
                },
            });
            socket_service_js_1.socketManager.notifyMessageRead(chatId, userId, messageIds);
        }
        return res.json({ success: true, count: unreadReceipts.length });
    }
    catch (error) {
        console.error('Mark read error:', error);
        return res.status(500).json({ message: 'Ошибка при обновлении статуса прочтения' });
    }
}
async function forwardMessages(req, res) {
    try {
        const userId = req.user?.id;
        if (!userId)
            return res.status(401).json({ message: 'Не авторизован' });
        const { targetChatId, messageIds } = req.body;
        if (!targetChatId || !messageIds || !Array.isArray(messageIds) || messageIds.length === 0) {
            return res.status(400).json({ message: 'Выберите целевой чат и сообщения' });
        }
        // Verify membership in target chat
        const targetMember = await client_js_1.default.chatMember.findFirst({
            where: { chatId: targetChatId, userId },
            include: { chat: { include: { members: true } } },
        });
        if (!targetMember) {
            return res.status(403).json({ message: 'У вас нет доступа к целевому чату' });
        }
        // Fetch messages to forward
        const messages = await client_js_1.default.message.findMany({
            where: { id: { in: messageIds } },
            include: { chat: true, attachments: true },
        });
        // Check if any message is from a confidential chat!
        const hasConfidential = messages.some((m) => m.chat.isConfidential);
        if (hasConfidential) {
            return res.status(403).json({
                message: 'Пересылка сообщений из конфиденциальных чатов строго запрещена политикой безопасности!',
            });
        }
        const createdMessages = [];
        for (const msg of messages) {
            let content = msg.content;
            let isEncrypted = false;
            let iv = null;
            let authTag = null;
            // If target chat is confidential, encrypt it
            if (targetMember.chat.isConfidential) {
                const enc = (0, crypto_service_js_1.encryptMessage)(content);
                content = enc.content;
                iv = enc.iv;
                authTag = enc.authTag;
                isEncrypted = true;
            }
            const newMsg = await client_js_1.default.message.create({
                data: {
                    chatId: targetChatId,
                    senderId: userId,
                    content: content,
                    isEncrypted,
                    iv,
                    authTag,
                    attachments: msg.attachments.length > 0 ? {
                        create: msg.attachments.map((att) => ({
                            originalName: att.originalName,
                            fileName: att.fileName,
                            filePath: att.filePath,
                            fileType: att.fileType,
                            fileSize: att.fileSize,
                            mimeType: att.mimeType,
                        })),
                    } : undefined,
                },
                include: {
                    sender: {
                        select: { id: true, fullName: true, avatarUrl: true, position: true },
                    },
                    attachments: true,
                },
            });
            // Receipts
            const otherMembers = targetMember.chat.members.filter((m) => m.userId !== userId);
            if (otherMembers.length > 0) {
                await client_js_1.default.messageReceipt.createMany({
                    data: otherMembers.map((m) => ({
                        messageId: newMsg.id,
                        userId: m.userId,
                        status: 'DELIVERED',
                    })),
                });
            }
            const clientMsg = formatMessageForClient(newMsg);
            const receipts = await client_js_1.default.messageReceipt.findMany({
                where: { messageId: newMsg.id },
            });
            const completeMsg = { ...clientMsg, receipts };
            socket_service_js_1.socketManager.notifyNewMessage(targetChatId, completeMsg);
            createdMessages.push(completeMsg);
        }
        return res.status(201).json({ messages: createdMessages });
    }
    catch (error) {
        console.error('Forward messages error:', error);
        return res.status(500).json({ message: 'Ошибка при пересылке сообщений' });
    }
}
async function searchMessages(req, res) {
    try {
        const userId = req.user?.id;
        if (!userId)
            return res.status(401).json({ message: 'Не авторизован' });
        const query = (req.query.q || '').trim().toLowerCase();
        const chatId = req.query.chatId;
        if (!query) {
            return res.json({ messages: [] });
        }
        // Find chats the user is part of
        const userMemberships = await client_js_1.default.chatMember.findMany({
            where: {
                userId,
                ...(chatId ? { chatId } : {}),
            },
            select: { chatId: true },
        });
        const allowedChatIds = userMemberships.map((m) => m.chatId);
        const messages = await client_js_1.default.message.findMany({
            where: {
                chatId: { in: allowedChatIds },
            },
            include: {
                chat: { select: { id: true, name: true, isGroup: true, isConfidential: true } },
                sender: { select: { id: true, fullName: true, avatarUrl: true } },
                attachments: true,
            },
            orderBy: { createdAt: 'desc' },
            take: 100,
        });
        // Decrypt and filter by query
        const results = messages
            .map((msg) => {
            const decrypted = formatMessageForClient(msg);
            return decrypted;
        })
            .filter((msg) => {
            return (msg.content.toLowerCase().includes(query) ||
                msg.attachments.some((att) => att.originalName.toLowerCase().includes(query)));
        });
        return res.json({ messages: results });
    }
    catch (error) {
        console.error('Search messages error:', error);
        return res.status(500).json({ message: 'Ошибка при поиске сообщений' });
    }
}
