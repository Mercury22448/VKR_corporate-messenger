import { Server as SocketServer, Socket } from 'socket.io';
import { verifyToken } from './auth.service.js';
import prisma from '../prisma/client.js';

interface AuthenticatedSocket extends Socket {
  userId?: string;
}

class SocketManager {
  private io: SocketServer | null = null;
  // Map of userId -> Set of active socket ids
  private activeUsers = new Map<string, Set<string>>();

  init(io: SocketServer) {
    this.io = io;

    // Authentication middleware for Socket.io
    io.use(async (socket: AuthenticatedSocket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.query.token;
        if (!token) {
          return next(new Error('Authentication error: Token required'));
        }

        const payload = verifyToken(token as string) as { userId: string };
        socket.userId = payload.userId;
        next();
      } catch (err) {
        return next(new Error('Authentication error: Invalid token'));
      }
    });

    io.on('connection', async (socket: AuthenticatedSocket) => {
      const userId = socket.userId;
      if (!userId) {
        socket.disconnect();
        return;
      }

      // Add socket to user's set
      if (!this.activeUsers.has(userId)) {
        this.activeUsers.set(userId, new Set());
      }
      this.activeUsers.get(userId)!.add(socket.id);

      // Join personal room for notifications
      socket.join(`user:${userId}`);

      // Broadcast user is online
      this.broadcastUserStatus(userId, true);

      // Join chat rooms the user is a member of
      try {
        const memberships = await prisma.chatMember.findMany({
          where: { userId },
          select: { chatId: true },
        });
        memberships.forEach((m) => socket.join(`chat:${m.chatId}`));
      } catch (err) {
        console.error('Error joining chat rooms:', err);
      }

      // Handle typing event
      socket.on('chat:typing', (data: { chatId: string; isTyping: boolean; userName: string }) => {
        socket.to(`chat:${data.chatId}`).emit('chat:typing', {
          chatId: data.chatId,
          userId,
          userName: data.userName,
          isTyping: data.isTyping,
        });
      });

      // Handle manual read receipt event via websocket
      socket.on('message:read_ack', async (data: { chatId: string; messageIds: string[] }) => {
        if (!data.messageIds || !data.messageIds.length) return;

        try {
          await prisma.messageReceipt.updateMany({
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
        } catch (err) {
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
            await prisma.user.update({
              where: { id: userId },
              data: { lastSeen: now },
            }).catch(() => {});
            this.broadcastUserStatus(userId, false, now);
          }
        }
      });
    });
  }

  isUserOnline(userId: string): boolean {
    const sockets = this.activeUsers.get(userId);
    return Boolean(sockets && sockets.size > 0);
  }

  getOnlineUserIds(): string[] {
    return Array.from(this.activeUsers.keys());
  }

  broadcastUserStatus(userId: string, isOnline: boolean, lastSeen?: Date) {
    if (!this.io) return;
    this.io.emit('user:status', {
      userId,
      isOnline,
      lastSeen: lastSeen || new Date(),
    });
  }

  notifyNewMessage(chatId: string, message: any) {
    if (!this.io) return;
    this.io.to(`chat:${chatId}`).emit('message:new', { chatId, message });
  }

  notifyMessageEdited(chatId: string, message: any) {
    if (!this.io) return;
    this.io.to(`chat:${chatId}`).emit('message:edited', { chatId, message });
  }

  notifyPinnedChanged(chatId: string, pinnedMessages: any[]) {
    if (!this.io) return;
    this.io.to(`chat:${chatId}`).emit('chat:pinned_changed', { chatId, pinnedMessages });
  }

  notifyNewChat(userIds: string[], chat: any) {
    if (!this.io) return;
    userIds.forEach((userId) => {
      this.io!.to(`user:${userId}`).emit('chat:created', { chat });
      // Add sockets of this user to the new chat room
      const socketIds = this.activeUsers.get(userId);
      if (socketIds) {
        socketIds.forEach((sid) => {
          const socket = this.io!.sockets.sockets.get(sid);
          if (socket) socket.join(`chat:${chat.id}`);
        });
      }
    });
  }

  notifyMessageRead(chatId: string, userId: string, messageIds: string[]) {
    if (!this.io) return;
    this.io.to(`chat:${chatId}`).emit('message:read', { chatId, userId, messageIds });
  }
}

export const socketManager = new SocketManager();
