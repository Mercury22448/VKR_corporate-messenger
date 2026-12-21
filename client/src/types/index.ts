export interface User {
  id: string;
  email: string;
  fullName: string;
  position: string;
  role: string;
  avatarUrl?: string | null;
  isOnline?: boolean;
  lastSeen?: string;
  isTwoFactorEnabled?: boolean;
}

export interface Attachment {
  id: string;
  originalName: string;
  fileName: string;
  filePath: string;
  fileType: 'image' | 'video' | 'document';
  fileSize: number;
  mimeType: string;
  createdAt?: string;
}

export interface MessageReceipt {
  id: string;
  messageId: string;
  userId: string;
  status: 'DELIVERED' | 'READ';
  readAt?: string | null;
  user?: {
    id: string;
    fullName: string;
  };
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  content: string;
  isEncrypted: boolean;
  iv?: string | null;
  authTag?: string | null;
  isEdited: boolean;
  replyToId?: string | null;
  createdAt: string;
  updatedAt: string;
  sender: {
    id: string;
    fullName: string;
    avatarUrl?: string | null;
    position?: string;
  };
  replyTo?: {
    id: string;
    content: string;
    sender: {
      id: string;
      fullName: string;
    };
  } | null;
  attachments?: Attachment[];
  receipts?: MessageReceipt[];
  pending?: boolean;
}

export interface ChatMember {
  id: string;
  chatId: string;
  userId: string;
  role: 'ADMIN' | 'MEMBER';
  user: User;
}

export interface PinnedMessage {
  id: string;
  chatId: string;
  messageId: string;
  pinnedById: string;
  pinnedAt: string;
  message: Message;
  pinnedBy: {
    id: string;
    fullName: string;
  };
}

export interface Chat {
  id: string;
  name?: string | null;
  description?: string | null;
  avatarUrl?: string | null;
  isGroup: boolean;
  isConfidential: boolean;
  createdAt: string;
  updatedAt: string;
  members: ChatMember[];
  lastMessage?: Message | null;
  unreadCount?: number;
  otherUser?: User | null;
  pinnedMessages?: PinnedMessage[];
}
