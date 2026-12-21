"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.socketManager = void 0;
const auth_service_js_1 = require("./auth.service.js");
const client_js_1 = __importDefault(require("../prisma/client.js"));
class SocketManager {
    io = null;
    // Map of userId -> Set of active socket ids
    activeUsers = new Map();
    init(io) {
        this.io = io;
        // Authentication middleware for Socket.io
        io.use(async (socket, next) => {
            try {
                const token = socket.handshake.auth.token || socket.handshake.query.token;
                if (!token) {
                    return next(new Error('Authentication error: Token required'));
                }
                const payload = (0, auth_service_js_1.verifyToken)(token);
                socket.userId = payload.userId;
                next();
            }
            catch (err) {
                return next(new Error('Authentication error: Invalid token'));
            }
        });
        io.on('connection', async (socket) => {
            const userId = socket.userId;
            if (!userId) {
                socket.disconnect();
                return;
            }
            // Add socket to user's set
            if (!this.activeUsers.has(userId)) {
                this.activeUsers.set(userId, new Set());
            }
            this.activeUsers.get(userId).add(socket.id);
            // Join personal room for notifications
            socket.join(`user:${userId}`);
            // Broadcast user is online
            this.broadcastUserStatus(userId, true);
            // Join chat rooms the user is a member of
            try {
                const memberships = await client_js_1.default.chatMember.findMany({
                    where: { userId },
                    select: { chatId: true },
                });
                memberships.forEach((m) => socket.join(`chat:${m.chatId}`));
            }
            catch (err) {
                console.error('Error joining chat rooms:', err);
            }
            // Handle typing event
            socket.on('chat:typing', (data) => {
                socket.to(`chat:${data.chatId}`).emit('chat:typing', {
                    chatId: data.chatId,
                    userId,
                    userName: data.userName,
                    isTyping: data.isTyping,
                });
            });
            // Handle manual read receipt event via websocket
            socket.on('message:read_ack', async (data) => {
                if (!data.messageIds || !data.messageIds.length)
                    return;
                try {
                    await client_js_1.default.messageReceipt.updateMany({
                        where: {
                            messageId: { in: data.messageIds },
                            userId,
                            status: { not: 'READ' },
                        },
                        data: {
                            status: 'READ',
                            readAt: new Date(),
                        },
                    });
                    // Notify chat participants
                    socket.to(`chat:${data.chatId}`).emit('message:read', {
                        chatId: data.chatId,
                        userId,
                        messageIds: data.messageIds,
                    });
                }
                catch (err) {
                    console.error('Error in message:read_ack:', err);
                }
            });
            // Handle disconnect
            socket.on('disconnect', async () => {
                const userSockets = this.activeUsers.get(userId);
                if (userSockets) {
                    userSockets.delete(socket.id);
                    if (userSockets.size === 0) {
                        this.activeUsers.delete(userId);
                        // Update last seen in DB
                        const now = new Date();
                        await client_js_1.default.user.update({
                            where: { id: userId },
                            data: { lastSeen: now },
                        }).catch(() => { });
                        this.broadcastUserStatus(userId, false, now);
                    }
                }
            });
        });
    }
    isUserOnline(userId) {
        const sockets = this.activeUsers.get(userId);
        return Boolean(sockets && sockets.size > 0);
    }
    getOnlineUserIds() {
        return Array.from(this.activeUsers.keys());
    }
    broadcastUserStatus(userId, isOnline, lastSeen) {
        if (!this.io)
            return;
        this.io.emit('user:status', {
            userId,
            isOnline,
            lastSeen: lastSeen || new Date(),
        });
    }
    notifyNewMessage(chatId, message) {
        if (!this.io)
            return;
        this.io.to(`chat:${chatId}`).emit('message:new', { chatId, message });
    }
    notifyMessageEdited(chatId, message) {
        if (!this.io)
            return;
        this.io.to(`chat:${chatId}`).emit('message:edited', { chatId, message });
    }
    notifyPinnedChanged(chatId, pinnedMessages) {
        if (!this.io)
            return;
        this.io.to(`chat:${chatId}`).emit('chat:pinned_changed', { chatId, pinnedMessages });
    }
    notifyNewChat(userIds, chat) {
        if (!this.io)
            return;
        userIds.forEach((userId) => {
            this.io.to(`user:${userId}`).emit('chat:created', { chat });
            // Add sockets of this user to the new chat room
            const socketIds = this.activeUsers.get(userId);
            if (socketIds) {
                socketIds.forEach((sid) => {
                    const socket = this.io.sockets.sockets.get(sid);
                    if (socket)
                        socket.join(`chat:${chat.id}`);
                });
            }
        });
    }
    notifyMessageRead(chatId, userId, messageIds) {
        if (!this.io)
            return;
        this.io.to(`chat:${chatId}`).emit('message:read', { chatId, userId, messageIds });
    }
}
exports.socketManager = new SocketManager();
