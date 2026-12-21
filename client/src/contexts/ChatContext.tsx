import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { Chat, Message, PinnedMessage } from '../types';
import { api, BASE_URL } from '../services/api';
import { useAuth } from './AuthContext';

interface ChatContextType {
  chats: Chat[];
  activeChat: Chat | null;
  messages: Message[];
  isLoadingChats: boolean;
  isLoadingMessages: boolean;
  replyingTo: Message | null;
  editingMessage: Message | null;
  typingUsers: { [chatId: string]: string[] };
  onlineUsers: Set<string>;
  selectChat: (chatId: string) => Promise<void>;
  sendMessage: (content: string, attachments?: any[]) => Promise<void>;
  editMessage: (messageId: string, content: string) => Promise<void>;
  togglePin: (messageId: string) => Promise<void>;
  forwardMessages: (targetChatId: string, messageIds: string[]) => Promise<void>;
  setReplyingTo: (msg: Message | null) => void;
  setEditingMessage: (msg: Message | null) => void;
  refreshChats: () => Promise<void>;
  sendTyping: (isTyping: boolean) => void;
}

const ChatContext = createContext<ChatContextType | undefined>(undefined);

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token } = useAuth();
  const [chats, setChats] = useState<Chat[]>([]);
  const [activeChat, setActiveChat] = useState<Chat | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoadingChats, setIsLoadingChats] = useState(false);
  const [isLoadingMessages, setIsLoadingMessages] = useState(false);
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [editingMessage, setEditingMessage] = useState<Message | null>(null);
  const [typingUsers, setTypingUsers] = useState<{ [chatId: string]: string[] }>({});
  const [onlineUsers, setOnlineUsers] = useState<Set<string>>(new Set());

  const socketRef = useRef<Socket | null>(null);
  const activeChatIdRef = useRef<string | null>(null);

  useEffect(() => {
    activeChatIdRef.current = activeChat?.id || null;
  }, [activeChat]);

  // Load chat list
  const refreshChats = useCallback(async () => {
    if (!token) return;
    try {
      setIsLoadingChats(true);
      const res = await api.getChats();
      setChats(res.chats);
    } catch (err) {
      console.error('Failed to load chats:', err);
    } finally {
      setIsLoadingChats(false);
    }
  }, [token]);

  // Setup Socket.IO connection
  useEffect(() => {
    if (!token) {
      if (socketRef.current) {
        socketRef.current.disconnect();
        socketRef.current = null;
      }
      return;
    }

    const socket = io(BASE_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      console.log('🔌 Socket connected to Agronout server');
      refreshChats();
    });

    socket.on('user:status', (data: { userId: string; isOnline: boolean; lastSeen: string }) => {
      setOnlineUsers((prev) => {
        const next = new Set(prev);
        if (data.isOnline) {
          next.add(data.userId);
        } else {
          next.delete(data.userId);
        }
        return next;
      });

      // Update chats state
      setChats((prev) =>
        prev.map((c) => {
          if (!c.isGroup && c.otherUser?.id === data.userId) {
            return {
              ...c,
              otherUser: { ...c.otherUser, isOnline: data.isOnline, lastSeen: data.lastSeen },
            };
          }
          return {
            ...c,
            members: c.members.map((m) =>
              m.userId === data.userId ? { ...m, user: { ...m.user, isOnline: data.isOnline } } : m
            ),
          };
        })
      );
    });

    socket.on('message:new', (data: { chatId: string; message: Message }) => {
      const { chatId, message } = data;

      // Update messages in active chat
      if (activeChatIdRef.current === chatId) {
        setMessages((prev) => {
          if (prev.some((m) => m.id === message.id)) return prev;
          return [...prev, message];
        });

        // Auto mark as read if active
        if (user && message.senderId !== user.id) {
          api.markRead(chatId).catch(() => {});
          socket.emit('message:read_ack', { chatId, messageIds: [message.id] });
        }
      }

      // Update last message in chats list and move updated chat to top
      setChats((prev) => {
        const chatIndex = prev.findIndex((c) => c.id === chatId);
        if (chatIndex === -1) {
          refreshChats();
          return prev;
        }

        const targetChat = prev[chatIndex];
        const isCurrentChat = activeChatIdRef.current === chatId;
        const updatedChat: Chat = {
          ...targetChat,
          lastMessage: message,
          unreadCount: isCurrentChat || message.senderId === user?.id ? 0 : (targetChat.unreadCount || 0) + 1,
          updatedAt: message.createdAt,
        };

        const remainingChats = prev.filter((c) => c.id !== chatId);
        return [updatedChat, ...remainingChats];
      });

      // Desktop notification if in Electron and message is from someone else
      if (user && message.senderId !== user.id && (window as any).desktopApi) {
        (window as any).desktopApi.sendNotification(
          message.sender.fullName,
          message.isEncrypted ? '🔒 Зашифрованное сообщение' : message.content || 'Отправлен файл'
        );
      }
    });

    socket.on('message:edited', (data: { chatId: string; message: Message }) => {
      if (activeChatIdRef.current === data.chatId) {
        setMessages((prev) => prev.map((m) => (m.id === data.message.id ? data.message : m)));
      }
      setChats((prev) =>
        prev.map((c) =>
          c.id === data.chatId && c.lastMessage?.id === data.message.id
            ? { ...c, lastMessage: data.message }
            : c
        )
      );
    });

    socket.on('message:read', (data: { chatId: string; userId: string; messageIds: string[] }) => {
      if (activeChatIdRef.current === data.chatId) {
        setMessages((prev) =>
          prev.map((msg) => {
            if (data.messageIds.includes(msg.id)) {
              const receipts = msg.receipts || [];
              const updatedReceipts = receipts.map((r) =>
                r.userId === data.userId ? { ...r, status: 'READ' as const, readAt: new Date().toISOString() } : r
              );
              return { ...msg, receipts: updatedReceipts };
            }
            return msg;
          })
        );
      }
    });

    socket.on('chat:pinned_changed', (data: { chatId: string; pinnedMessages: PinnedMessage[] }) => {
      if (activeChatIdRef.current === data.chatId) {
        setActiveChat((prev) => (prev ? { ...prev, pinnedMessages: data.pinnedMessages } : prev));
      }
    });

    socket.on('chat:created', () => {
      refreshChats();
    });

    socket.on('chat:typing', (data: { chatId: string; userId: string; userName: string; isTyping: boolean }) => {
      if (data.userId === user?.id) return;
      setTypingUsers((prev) => {
        const currentList = prev[data.chatId] || [];
        if (data.isTyping) {
          if (!currentList.includes(data.userName)) {
            return { ...prev, [data.chatId]: [...currentList, data.userName] };
          }
        } else {
          return { ...prev, [data.chatId]: currentList.filter((u) => u !== data.userName) };
        }
        return prev;
      });
    });

    return () => {
      socket.disconnect();
    };
  }, [token, user?.id, refreshChats]);

  // Select a chat
  const selectChat = async (chatId: string) => {
    try {
      setIsLoadingMessages(true);
      setReplyingTo(null);
      setEditingMessage(null);

      const [chatRes, msgRes] = await Promise.all([
        api.getChat(chatId),
        api.getMessages(chatId),
      ]);

      setActiveChat(chatRes.chat);
      setMessages(msgRes.messages);

      // Mark read
      await api.markRead(chatId);
      setChats((prev) =>
        prev.map((c) => (c.id === chatId ? { ...c, unreadCount: 0 } : c))
      );
    } catch (err) {
      console.error('Failed to select chat:', err);
    } finally {
      setIsLoadingMessages(false);
    }
  };

  // Send message
  const sendMessage = async (content: string, attachments?: any[]) => {
    if (!activeChat) return;

    try {
      const res = await api.sendMessage(activeChat.id, {
        content,
        replyToId: replyingTo?.id,
        attachments,
      });

      setReplyingTo(null);

      // Append to messages if not already arrived via socket
      setMessages((prev) => {
        if (prev.some((m) => m.id === res.message.id)) return prev;
        return [...prev, res.message];
      });

      // Move active chat to the top of the chat list
      setChats((prev) => {
        const chatIndex = prev.findIndex((c) => c.id === activeChat.id);
        if (chatIndex === -1) return prev;
        const targetChat = prev[chatIndex];
        const updatedChat: Chat = {
          ...targetChat,
          lastMessage: res.message,
          updatedAt: res.message.createdAt,
        };
        const remainingChats = prev.filter((c) => c.id !== activeChat.id);
        return [updatedChat, ...remainingChats];
      });
    } catch (err) {
      console.error('Failed to send message:', err);
      throw err;
    }
  };

  // Edit message
  const editMessage = async (messageId: string, content: string) => {
    if (!activeChat) return;
    try {
      const res = await api.editMessage(activeChat.id, messageId, content);
      setEditingMessage(null);
      setMessages((prev) => prev.map((m) => (m.id === messageId ? res.message : m)));
    } catch (err) {
      console.error('Failed to edit message:', err);
      throw err;
    }
  };

  // Toggle pin
  const togglePin = async (messageId: string) => {
    if (!activeChat) return;
    try {
      const res = await api.togglePin(activeChat.id, messageId);
      setActiveChat((prev) => (prev ? { ...prev, pinnedMessages: res.pinnedMessages } : prev));
    } catch (err) {
      console.error('Failed to toggle pin:', err);
      throw err;
    }
  };

  // Forward messages
  const forwardMessages = async (targetChatId: string, messageIds: string[]) => {
    try {
      await api.forwardMessages(targetChatId, messageIds);
      refreshChats();
    } catch (err) {
      console.error('Failed to forward messages:', err);
      throw err;
    }
  };

  // Typing event
  const sendTyping = (isTyping: boolean) => {
    if (!activeChat || !socketRef.current || !user) return;
    socketRef.current.emit('chat:typing', {
      chatId: activeChat.id,
      isTyping,
      userName: user.fullName,
    });
  };

  return (
    <ChatContext.Provider
      value={{
        chats,
        activeChat,
        messages,
        isLoadingChats,
        isLoadingMessages,
        replyingTo,
        editingMessage,
        typingUsers,
        onlineUsers,
        selectChat,
        sendMessage,
        editMessage,
        togglePin,
        forwardMessages,
        setReplyingTo,
        setEditingMessage,
        refreshChats,
        sendTyping,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export function useChat() {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error('useChat must be used within ChatProvider');
  }
  return context;
}
