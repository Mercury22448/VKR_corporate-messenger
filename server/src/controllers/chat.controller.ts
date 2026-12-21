import { Response } from 'express';
import prisma from '../prisma/client.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import { encryptMessage, decryptMessage } from '../services/crypto.service.js';
import { socketManager } from '../services/socket.service.js';

// Helper to format/decrypt message for authorized user
function formatMessageForClient(msg: any) {
  let content = msg.content;
  if (msg.isEncrypted && msg.iv && msg.authTag) {
    content = decryptMessage(msg.content, msg.iv, msg.authTag);
  }

  // Format replyTo if exists
  let replyTo = null;
  if (msg.replyTo) {
    let replyContent = msg.replyTo.content;
    if (msg.replyTo.isEncrypted && msg.replyTo.iv && msg.replyTo.authTag) {
      replyContent = decryptMessage(msg.replyTo.content, msg.replyTo.iv, msg.replyTo.authTag);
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

export async function getChats(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'Не авторизован' });

    const memberships = await prisma.chatMember.findMany({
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

    const chats = await Promise.all(
      memberships.map(async (m) => {
        const chat = m.chat;
        const lastMsgRaw = chat.messages[0] || null;
        let lastMessage = null;

        if (lastMsgRaw) {
          lastMessage = formatMessageForClient(lastMsgRaw);
        }

        // Count unread messages
        const unreadCount = await prisma.messageReceipt.count({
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
              isOnline: socketManager.isUserOnline(otherMember.user.id),
            };
            displayName = otherMember.user.fullName;
            displayAvatar = otherMember.user.avatarUrl;
          }
        }

        const membersWithOnline = chat.members.map((mem) => ({
          ...mem,
          user: {
            ...mem.user,
            isOnline: socketManager.isUserOnline(mem.user.id),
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
      })
    );

    return res.json({ chats });
  } catch (error) {
    console.error('Get chats error:', error);
    return res.status(500).json({ message: 'Ошибка при получении списка чатов' });
  }
}

export async function createChat(req: AuthenticatedRequest, res: Response) {
  try {
    const currentUserId = req.user?.id;
    if (!currentUserId) return res.status(401).json({ message: 'Не авторизован' });

    const { name, participantIds, isGroup, isConfidential, description } = req.body;

    if (!participantIds || !Array.isArray(participantIds) || participantIds.length === 0) {
      return res.status(400).json({ message: 'Выберите участников чата' });
    }

    const allMemberIds = Array.from(new Set([currentUserId, ...participantIds]));

    // If 1-on-1 chat and same confidentiality, check if already exists
    if (!isGroup && allMemberIds.length === 2) {
      const otherUserId = allMemberIds.find((id) => id !== currentUserId)!;
      const existingDirectChat = await prisma.chat.findFirst({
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
    const newChat = await prisma.chat.create({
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

    socketManager.notifyNewChat(allMemberIds, newChat);

    return res.status(201).json({ chat: newChat });
  } catch (error) {
    console.error('Create chat error:', error);
    return res.status(500).json({ message: 'Ошибка при создании чата' });
  }
}

export async function getChatById(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    const member = await prisma.chatMember.findFirst({
      where: { chatId: id, userId },
    });

    if (!member) {
      return res.status(403).json({ message: 'У вас нет доступа к этому чату' });
    }

    const chat = await prisma.chat.findUnique({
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

    if (!chat) return res.status(404).json({ message: 'Чат не найден' });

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
          isOnline: socketManager.isUserOnline(other.user.id),
        };
        displayName = other.user.fullName;
        displayAvatar = other.user.avatarUrl;
      }
    }

    const membersWithOnline = chat.members.map((mem) => ({
      ...mem,
      user: {
        ...mem.user,
        isOnline: socketManager.isUserOnline(mem.user.id),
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
  } catch (error) {
    console.error('Get chat by id error:', error);
    return res.status(500).json({ message: 'Ошибка при получении чата' });
  }
}

export async function getChatMessages(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    const { id } = req.params;

    const member = await prisma.chatMember.findFirst({
      where: { chatId: id, userId },
    });

    if (!member) {
      return res.status(403).json({ message: 'У вас нет доступа к этому чату' });
    }

    const messages = await prisma.message.findMany({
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
  } catch (error) {
    console.error('Get messages error:', error);
    return res.status(500).json({ message: 'Ошибка при получении сообщений' });
  }
}

export async function sendMessage(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'Не авторизован' });

    const { id: chatId } = req.params;
    const { content, replyToId, attachments } = req.body;

    if (!content && (!attachments || attachments.length === 0)) {
      return res.status(400).json({ message: 'Сообщение не может быть пустым' });
    }

    const member = await prisma.chatMember.findFirst({
      where: { chatId, userId },
      include: { chat: { include: { members: true } } },
    });

    if (!member) {
      return res.status(403).json({ message: 'У вас нет доступа к этому чату' });
    }

    const isConfidential = member.chat.isConfidential;
    let finalContent = content || '';
    let isEncrypted = false;
    let iv: string | null = null;
    let authTag: string | null = null;

    if (isConfidential && finalContent) {
      const enc = encryptMessage(finalContent);
      finalContent = enc.content;
      iv = enc.iv;
      authTag = enc.authTag;
      isEncrypted = true;
    }

    // Create message
    const message = await prisma.message.create({
      data: {
        chatId,
        senderId: userId,
        content: finalContent,
        isEncrypted,
        iv,
        authTag,
        replyToId: replyToId || null,
        attachments: attachments && attachments.length > 0 ? {
          create: attachments.map((att: any) => ({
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
      await prisma.messageReceipt.createMany({
        data: otherMembers.map((m) => ({
          messageId: message.id,
          userId: m.userId,
          status: 'DELIVERED',
        })),
      });
    }

    // Update chat updatedAt
    await prisma.chat.update({
      where: { id: chatId },
      data: { updatedAt: new Date() },
    });

    // Format for socket and response
    const clientMessage = formatMessageForClient(message);
    const receipts = await prisma.messageReceipt.findMany({
      where: { messageId: message.id },
    });
    const messageWithReceipts = { ...clientMessage, receipts };

    socketManager.notifyNewMessage(chatId, messageWithReceipts);

    return res.status(201).json({ message: messageWithReceipts });
  } catch (error) {
    console.error('Send message error:', error);
    return res.status(500).json({ message: 'Ошибка при отправке сообщения' });
  }
}

export async function editMessage(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    const { id: chatId, messageId } = req.params;
    const { content } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ message: 'Текст сообщения не может быть пустым' });
    }

    const message = await prisma.message.findUnique({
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
      const enc = encryptMessage(finalContent);
      finalContent = enc.content;
      iv = enc.iv;
      authTag = enc.authTag;
    }

    const updated = await prisma.message.update({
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
    socketManager.notifyMessageEdited(chatId, clientMsg);

    return res.json({ message: clientMsg });
  } catch (error) {
    console.error('Edit message error:', error);
    return res.status(500).json({ message: 'Ошибка при редактировании сообщения' });
  }
}

export async function togglePinMessage(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'Не авторизован' });

    const { id: chatId, messageId } = req.params;

    const member = await prisma.chatMember.findFirst({
      where: { chatId, userId },
    });

    if (!member) {
      return res.status(403).json({ message: 'У вас нет доступа к этому чату' });
    }

    const existingPin = await prisma.pinnedMessage.findUnique({
      where: {
        chatId_messageId: { chatId, messageId },
      },
    });

    if (existingPin) {
      // Unpin
      await prisma.pinnedMessage.delete({
        where: { id: existingPin.id },
      });
    } else {
      // Pin
      await prisma.pinnedMessage.create({
        data: {
          chatId,
          messageId,
          pinnedById: userId,
        },
      });
    }

    const currentPins = await prisma.pinnedMessage.findMany({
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

    socketManager.notifyPinnedChanged(chatId, decryptedPins);

    return res.json({ pinnedMessages: decryptedPins });
  } catch (error) {
    console.error('Toggle pin error:', error);
    return res.status(500).json({ message: 'Ошибка при закреплении сообщения' });
  }
}

export async function markChatRead(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'Не авторизован' });

    const { id: chatId } = req.params;

    const unreadReceipts = await prisma.messageReceipt.findMany({
      where: {
        userId,
        message: { chatId },
        status: { not: 'READ' },
      },
      select: { messageId: true },
    });

    if (unreadReceipts.length > 0) {
      const messageIds = unreadReceipts.map((r) => r.messageId);

      await prisma.messageReceipt.updateMany({
        where: {
          userId,
          messageId: { in: messageIds },
        },
        data: {
          status: 'READ',
          readAt: new Date(),
        },
      });

      socketManager.notifyMessageRead(chatId, userId, messageIds);
    }

    return res.json({ success: true, count: unreadReceipts.length });
  } catch (error) {
    console.error('Mark read error:', error);
    return res.status(500).json({ message: 'Ошибка при обновлении статуса прочтения' });
  }
}

export async function forwardMessages(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'Не авторизован' });

    const { targetChatId, messageIds } = req.body;

    if (!targetChatId || !messageIds || !Array.isArray(messageIds) || messageIds.length === 0) {
      return res.status(400).json({ message: 'Выберите целевой чат и сообщения' });
    }

    // Verify membership in target chat
    const targetMember = await prisma.chatMember.findFirst({
      where: { chatId: targetChatId, userId },
      include: { chat: { include: { members: true } } },
    });

    if (!targetMember) {
      return res.status(403).json({ message: 'У вас нет доступа к целевому чату' });
    }

    // Fetch messages to forward
    const messages = await prisma.message.findMany({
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
        const enc = encryptMessage(content);
        content = enc.content;
        iv = enc.iv;
        authTag = enc.authTag;
        isEncrypted = true;
      }

      const newMsg = await prisma.message.create({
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
        await prisma.messageReceipt.createMany({
          data: otherMembers.map((m) => ({
            messageId: newMsg.id,
            userId: m.userId,
            status: 'DELIVERED',
          })),
        });
      }

      const clientMsg = formatMessageForClient(newMsg);
      const receipts = await prisma.messageReceipt.findMany({
        where: { messageId: newMsg.id },
      });
      const completeMsg = { ...clientMsg, receipts };

      socketManager.notifyNewMessage(targetChatId, completeMsg);
      createdMessages.push(completeMsg);
    }

    return res.status(201).json({ messages: createdMessages });
  } catch (error) {
    console.error('Forward messages error:', error);
    return res.status(500).json({ message: 'Ошибка при пересылке сообщений' });
  }
}

export async function searchMessages(req: AuthenticatedRequest, res: Response) {
  try {
    const userId = req.user?.id;
    if (!userId) return res.status(401).json({ message: 'Не авторизован' });

    const query = (req.query.q as string || '').trim().toLowerCase();
    const chatId = req.query.chatId as string | undefined;

    if (!query) {
      return res.json({ messages: [] });
    }

    // Find chats the user is part of
    const userMemberships = await prisma.chatMember.findMany({
      where: {
        userId,
        ...(chatId ? { chatId } : {}),
      },
      select: { chatId: true },
    });

    const allowedChatIds = userMemberships.map((m) => m.chatId);

    const messages = await prisma.message.findMany({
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
        return (
          msg.content.toLowerCase().includes(query) ||
          msg.attachments.some((att: any) => att.originalName.toLowerCase().includes(query))
        );
      });

    return res.json({ messages: results });
  } catch (error) {
    console.error('Search messages error:', error);
    return res.status(500).json({ message: 'Ошибка при поиске сообщений' });
  }
}
