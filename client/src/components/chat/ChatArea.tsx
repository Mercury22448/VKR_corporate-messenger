import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useChat } from '../../contexts/ChatContext';
import { Message, Attachment } from '../../types';
import { Avatar } from '../common/Avatar';
import { ContactProfileModal } from '../profile/ContactProfileModal';
import { GroupInfoModal } from './GroupInfoModal';
import { MediaViewerModal } from './MediaViewerModal';
import { api, BASE_URL } from '../../services/api';
import {
  Send,
  Paperclip,
  Lock,
  Pin,
  Reply,
  Edit2,
  Share2,
  Check,
  CheckCheck,
  Clock,
  X,
  FileText,
  Download,
  Search,
  AlertCircle,
  Eye,
  Film,
  File,
  ShieldAlert,
  Info,
} from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';
import { ru } from 'date-fns/locale';

interface ChatAreaProps {
  onOpenSearchInChat: () => void;
  onForwardMessage: (messageId: string) => void;
}

export const ChatArea: React.FC<ChatAreaProps> = ({
  onOpenSearchInChat,
  onForwardMessage,
}) => {
  const { user } = useAuth();
  const {
    activeChat,
    messages,
    isLoadingMessages,
    sendMessage,
    editMessage,
    togglePin,
    replyingTo,
    setReplyingTo,
    editingMessage,
    setEditingMessage,
    sendTyping,
    typingUsers,
  } = useChat();

  const [inputText, setInputText] = useState('');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [securityToast, setSecurityToast] = useState<string | null>(null);
  const [previewMediaUrl, setPreviewMediaUrl] = useState<string | null>(null);
  const [previewMediaName, setPreviewMediaName] = useState<string>('image.png');
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  const [showGroupInfo, setShowGroupInfo] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // When editing message changes, populate input
  useEffect(() => {
    if (editingMessage) {
      setInputText(editingMessage.content);
      setReplyingTo(null);
    }
  }, [editingMessage]);

  // Confidential chat clipboard blocking (Ctrl+C, Ctrl+Insert)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (activeChat?.isConfidential) {
        if ((e.ctrlKey || e.metaKey) && (e.key === 'c' || e.key === 'C' || e.key === 'Insert')) {
          e.preventDefault();
          showSecurityNotice('Копирование в конфиденциальных чатах запрещено политикой безопасности ООО «Агроноут»');
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeChat?.isConfidential]);

  const showSecurityNotice = (msg: string) => {
    setSecurityToast(msg);
    setTimeout(() => setSecurityToast(null), 4000);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setInputText(e.target.value);

    // Typing notification
    sendTyping(true);
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      sendTyping(false);
    }, 2000);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const filesArr = Array.from(e.target.files);
      setSelectedFiles((prev) => [...prev, ...filesArr]);
    }
  };

  const removeFile = (idx: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() && selectedFiles.length === 0) return;

    try {
      if (editingMessage) {
        // Edit mode
        await editMessage(editingMessage.id, inputText.trim());
        setInputText('');
      } else {
        // Send mode
        let uploadedAttachments: any[] = [];

        if (selectedFiles.length > 0) {
          setUploadingFiles(true);
          const uploadRes = await api.uploadFiles(selectedFiles);
          uploadedAttachments = uploadRes.files;
          setSelectedFiles([]);
          setUploadingFiles(false);
        }

        await sendMessage(inputText.trim(), uploadedAttachments);
        setInputText('');
      }
      sendTyping(false);
    } catch (err: any) {
      console.error('Error sending message:', err);
      setUploadingFiles(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const formatMessageTimestamp = (dateStr: string) => {
    const date = new Date(dateStr);
    return format(date, 'HH:mm');
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  // Group messages by date
  const renderDateSeparator = (dateStr: string) => {
    const date = new Date(dateStr);
    let label = format(date, 'd MMMM yyyy', { locale: ru });
    if (isToday(date)) label = 'Сегодня';
    else if (isYesterday(date)) label = 'Вчера';

    return (
      <div className="flex items-center justify-center my-4">
        <span className="rounded-full bg-slate-200/80 dark:bg-slate-800 px-3 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400 shadow-sm">
          {label}
        </span>
      </div>
    );
  };

  if (!activeChat) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center bg-slate-100/60 dark:bg-slate-950 p-6 text-center select-none">
        <div className="max-w-md space-y-4">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl bg-gradient-to-tr from-emerald-600 to-green-500 shadow-xl shadow-emerald-500/20 text-4xl">
            🌾
          </div>
          <h2 className="text-xl font-bold text-slate-800 dark:text-white">
            Корпоративный мессенджер ООО «Агроноут»
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Выберите сотрудника или рабочий канал слева для начала общения. В системе поддерживается сквозное шифрование AES-256 для конфиденциальных чатов и передача файлов проекта «Точные поля».
          </p>
          <div className="flex items-center justify-center gap-3 pt-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              🔒 On-Premise защита
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-200 dark:bg-slate-800 px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-300">
              ⚡ Реалтайм WebSocket
            </span>
          </div>
        </div>
      </main>
    );
  }

  const chatTitle = activeChat.isGroup
    ? activeChat.name || 'Групповой чат'
    : activeChat.otherUser?.fullName || 'Собеседник';
  const chatAvatar = activeChat.isGroup ? activeChat.avatarUrl : activeChat.otherUser?.avatarUrl;
  const isOnline = !activeChat.isGroup && Boolean(activeChat.otherUser?.isOnline);
  const activeTypingList = typingUsers[activeChat.id] || [];
  const latestPinned = activeChat.pinnedMessages?.[0];

  return (
    <main
      className={`flex-1 flex flex-col h-full bg-white dark:bg-slate-950 relative overflow-hidden ${
        activeChat.isConfidential ? 'select-none' : ''
      }`}
      onContextMenu={(e) => {
        if (activeChat.isConfidential) {
          e.preventDefault();
          showSecurityNotice('Контекстное меню отключено в конфиденциальном чате!');
        }
      }}
    >
      {/* Confidential Warning Toast */}
      {securityToast && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xl animate-in fade-in slide-in-from-top-2">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>{securityToast}</span>
        </div>
      )}

      {/* Chat Top Header */}
      <header className="px-5 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-white dark:bg-slate-900/90 backdrop-blur z-10 select-none">
        <div
          className="flex items-center gap-3 min-w-0 cursor-pointer group"
          onClick={() => {
            if (!activeChat.isGroup && activeChat.otherUser) {
              setSelectedContactId(activeChat.otherUser.id);
            } else if (activeChat.isGroup) {
              setShowGroupInfo(true);
            }
          }}
          title={!activeChat.isGroup ? 'Посмотреть профиль сотрудника' : 'Информация о группе'}
        >
          <Avatar
            name={chatTitle}
            avatarUrl={chatAvatar}
            size="md"
            showOnlineStatus={!activeChat.isGroup}
            isOnline={isOnline}
          />
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                {chatTitle}
              </h2>
              {activeChat.isConfidential && (
                <span className="flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-2 py-0.5 text-[10px] font-bold text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  <Lock className="h-2.5 w-2.5" /> AES-256
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {activeChat.isGroup ? (
                `${activeChat.members.length} сотрудников в группе`
              ) : isOnline ? (
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">В сети</span>
              ) : (
                activeChat.otherUser?.position || 'Не в сети'
              )}
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-1">
          {activeChat.isGroup && (
            <button
              type="button"
              onClick={() => setShowGroupInfo(true)}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              title="Информация о группе"
            >
              <Info className="h-4 w-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSearchInChat}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Поиск в этом чате"
          >
            <Search className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Confidential Safety Banner */}
      {activeChat.isConfidential && (
        <div className="bg-emerald-500/10 dark:bg-emerald-950/40 border-b border-emerald-500/20 px-4 py-1.5 flex items-center justify-between text-[11px] text-emerald-800 dark:text-emerald-300">
          <div className="flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
            <span>
              <strong>Конфиденциальный чат:</strong> сквозное шифрование AES-256-GCM. Копирование и пересылка заблокированы.
            </span>
          </div>
        </div>
      )}

      {/* Pinned Message Bar */}
      {latestPinned && (
        <div className="bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2 min-w-0">
            <Pin className="h-3.5 w-3.5 text-emerald-600 shrink-0 rotate-45" />
            <div className="min-w-0">
              <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                Закрепленное сообщение ({latestPinned.pinnedBy.fullName})
              </span>
              <p className="text-xs text-slate-800 dark:text-slate-200 truncate">
                {latestPinned.message.content || 'Вложение'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => togglePin(latestPinned.messageId)}
            className="text-[11px] text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 ml-2"
          >
            Открепить
          </button>
        </div>
      )}

      {/* Message List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {isLoadingMessages ? (
          <div className="flex flex-col items-center justify-center h-48 text-slate-400 text-xs">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-emerald-500 mb-2" />
            Загрузка переписки...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-slate-400 text-xs py-10">
            <p>В этом чате пока нет сообщений.</p>
            <p className="mt-1">Напишите первое сообщение коллегам!</p>
          </div>
        ) : (
          messages.map((msg, index) => {
            const isMe = msg.senderId === user?.id;
            const prevMsg = messages[index - 1];
            const isFirstOfDate =
              !prevMsg ||
              new Date(prevMsg.createdAt).toDateString() !==
                new Date(msg.createdAt).toDateString();

            // Status check
            let isRead = false;
            let isDelivered = false;
            if (isMe && msg.receipts && msg.receipts.length > 0) {
              isRead = msg.receipts.some((r) => r.status === 'READ');
              isDelivered = true;
            }

            return (
              <React.Fragment key={msg.id}>
                {isFirstOfDate && renderDateSeparator(msg.createdAt)}

                <div
                  className={`flex items-end gap-2 group ${
                    isMe ? 'justify-end' : 'justify-start'
                  }`}
                >
                  {/* Avatar for incoming */}
                  {!isMe && (
                    <Avatar
                      name={msg.sender.fullName}
                      avatarUrl={msg.sender.avatarUrl}
                      size="sm"
                      className="mb-0.5 shrink-0"
                      onClick={() => setSelectedContactId(msg.senderId)}
                    />
                  )}

                  <div
                    className={`relative max-w-[75%] rounded-2xl px-4 py-2.5 shadow-sm transition-all ${
                      isMe
                        ? 'bg-emerald-600 text-white rounded-br-sm'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-bl-sm border border-slate-200/60 dark:border-slate-700/60'
                    }`}
                  >
                    {/* Sender name for group chats */}
                    {!isMe && activeChat.isGroup && (
                      <p
                        onClick={() => setSelectedContactId(msg.senderId)}
                        className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mb-1 cursor-pointer hover:underline"
                        title="Посмотреть профиль сотрудника"
                      >
                        {msg.sender.fullName}
                      </p>
                    )}

                    {/* Reply quote banner */}
                    {msg.replyTo && (
                      <div
                        className={`mb-2 rounded-lg p-2 text-xs border-l-4 ${
                          isMe
                            ? 'bg-emerald-700/60 border-white/60 text-emerald-100'
                            : 'bg-slate-200/70 dark:bg-slate-700/60 border-emerald-500 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <p className="font-semibold text-[11px]">
                          {msg.replyTo.sender.fullName}
                        </p>
                        <p className="truncate opacity-80">{msg.replyTo.content || 'Файл'}</p>
                      </div>
                    )}

                    {/* Text content */}
                    {msg.content && (
                      <p className="text-xs leading-relaxed whitespace-pre-wrap break-words">
                        {msg.content}
                      </p>
                    )}

                    {/* Attachments */}
                    {msg.attachments && msg.attachments.length > 0 && (
                      <div className="mt-2 space-y-2">
                        {msg.attachments.map((att) => {
                          const fileUrl = `${BASE_URL}${att.filePath}`;

                          if (att.fileType === 'image') {
                            return (
                              <div
                                key={att.id}
                                className="overflow-hidden rounded-xl cursor-pointer group/img relative"
                                onClick={() => {
                                  setPreviewMediaUrl(fileUrl);
                                  setPreviewMediaName(att.originalName || 'Изображение');
                                }}
                              >
                                <img
                                  src={fileUrl}
                                  alt={att.originalName}
                                  className="max-h-60 max-w-full rounded-xl object-cover hover:scale-[1.02] transition-transform"
                                />
                                <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/img:opacity-100 flex items-center justify-center transition-opacity text-white">
                                  <Eye className="h-6 w-6" />
                                </div>
                              </div>
                            );
                          }

                          if (att.fileType === 'video') {
                            return (
                              <div key={att.id} className="overflow-hidden rounded-xl">
                                <video
                                  src={fileUrl}
                                  controls
                                  className="max-h-60 max-w-full rounded-xl"
                                />
                              </div>
                            );
                          }

                          // Document
                          return (
                            <a
                              key={att.id}
                              href={fileUrl}
                              download={att.originalName}
                              target="_blank"
                              rel="noreferrer"
                              className={`flex items-center gap-3 p-2.5 rounded-xl transition-all ${
                                isMe
                                  ? 'bg-emerald-700/60 hover:bg-emerald-700 text-white'
                                  : 'bg-white dark:bg-slate-700 hover:bg-slate-50 dark:hover:bg-slate-600 text-slate-800 dark:text-white border border-slate-200 dark:border-slate-600'
                              }`}
                            >
                              <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400">
                                <FileText className="h-5 w-5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold truncate">
                                  {att.originalName}
                                </p>
                                <p className="text-[10px] opacity-70">
                                  {formatFileSize(att.fileSize)}
                                </p>
                              </div>
                              <Download className="h-4 w-4 shrink-0 opacity-70" />
                            </a>
                          );
                        })}
                      </div>
                    )}

                    {/* Footer: Time, Edited, Delivery Status */}
                    <div
                      className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
                        isMe ? 'text-emerald-100' : 'text-slate-400'
                      }`}
                    >
                      {msg.isEncrypted && (
                        <span title="AES-256-GCM шифрование">
                          <Lock className="h-2.5 w-2.5 opacity-80" />
                        </span>
                      )}
                      {msg.isEdited && <span>(изменено)</span>}
                      <span>{formatMessageTimestamp(msg.createdAt)}</span>

                      {/* Status Checkmarks for outgoing */}
                      {isMe && (
                        <span>
                          {msg.pending ? (
                            <Clock className="h-3 w-3" />
                          ) : isRead ? (
                            <CheckCheck className="h-3.5 w-3.5 text-emerald-200 stroke-[2.5]" />
                          ) : isDelivered ? (
                            <Check className="h-3 w-3 text-emerald-200" />
                          ) : (
                            <Check className="h-3 w-3 text-emerald-200 opacity-60" />
                          )}
                        </span>
                      )}
                    </div>

                    {/* Actions Menu (Hover toolbar) */}
                    <div
                      className={`absolute top-0 -translate-y-1/2 opacity-0 group-hover:opacity-100 flex items-center gap-0.5 rounded-lg bg-white dark:bg-slate-900 shadow-md border border-slate-200 dark:border-slate-700 px-1 py-0.5 transition-opacity z-20 ${
                        isMe ? 'right-2' : 'left-2'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setReplyingTo(msg);
                          setEditingMessage(null);
                        }}
                        className="p-1 rounded text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                        title="Ответить"
                      >
                        <Reply className="h-3.5 w-3.5" />
                      </button>

                      {isMe && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingMessage(msg);
                            setReplyingTo(null);
                          }}
                          className="p-1 rounded text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                          title="Редактировать"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => togglePin(msg.id)}
                        className="p-1 rounded text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                        title="Закрепить / Открепить"
                      >
                        <Pin className="h-3.5 w-3.5" />
                      </button>

                      {/* Forward is strictly disabled for confidential chats */}
                      {!activeChat.isConfidential && (
                        <button
                          type="button"
                          onClick={() => onForwardMessage(msg.id)}
                          className="p-1 rounded text-slate-500 hover:text-emerald-600 dark:hover:text-emerald-400"
                          title="Переслать"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Typing indicator */}
      {activeTypingList.length > 0 && (
        <div className="px-6 py-1 text-[11px] text-emerald-600 dark:text-emerald-400 italic">
          {activeTypingList.join(', ')} печатает...
        </div>
      )}

      {/* Input Bar */}
      <footer className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 select-none">
        {/* Reply Preview Bar */}
        {replyingTo && (
          <div className="mb-2 flex items-center justify-between rounded-xl bg-slate-100 dark:bg-slate-800 p-2.5 border-l-4 border-emerald-500 text-xs">
            <div className="min-w-0 flex-1">
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                Ответ для {replyingTo.sender.fullName}:
              </span>
              <p className="text-slate-600 dark:text-slate-300 truncate">
                {replyingTo.content || 'Файл'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Edit Preview Bar */}
        {editingMessage && (
          <div className="mb-2 flex items-center justify-between rounded-xl bg-amber-50 dark:bg-amber-950/40 p-2.5 border-l-4 border-amber-500 text-xs">
            <div className="min-w-0 flex-1">
              <span className="font-bold text-amber-700 dark:text-amber-400">
                Редактирование сообщения:
              </span>
              <p className="text-slate-600 dark:text-slate-300 truncate">
                {editingMessage.content}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingMessage(null);
                setInputText('');
              }}
              className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Selected files preview */}
        {selectedFiles.length > 0 && (
          <div className="mb-2 flex flex-wrap gap-2">
            {selectedFiles.map((file, idx) => (
              <div
                key={idx}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 px-2.5 py-1 text-xs text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
              >
                <File className="h-3.5 w-3.5" />
                <span className="max-w-[150px] truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => removeFile(idx)}
                  className="hover:text-red-500"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}

        <form onSubmit={handleSend} className="flex items-end gap-2">
          {/* File attach button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploadingFiles}
            className="p-2.5 rounded-xl text-slate-500 hover:text-emerald-600 dark:text-slate-400 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            title="Прикрепить файл (фото, видео, документ)"
          >
            <Paperclip className="h-5 w-5" />
          </button>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFileSelect}
          />

          {/* Message input */}
          <div className="flex-1 relative">
            <textarea
              rows={1}
              value={inputText}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder={
                activeChat.isConfidential
                  ? '🔒 Защищенное сообщение (AES-256)...'
                  : 'Напишите сообщение...'
              }
              className="w-full resize-none rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/80 px-4 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 transition-all max-h-32 min-h-[40px]"
            />
          </div>

          {/* Send button */}
          <button
            type="submit"
            disabled={(!inputText.trim() && selectedFiles.length === 0) || uploadingFiles}
            className="p-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-600/20 transition-all disabled:opacity-40 shrink-0"
            title={editingMessage ? 'Сохранить изменения' : 'Отправить'}
          >
            <Send className="h-5 w-5" />
          </button>
        </form>
      </footer>

      {/* Media Zoom Modal */}
      {previewMediaUrl && (
        <MediaViewerModal
          url={previewMediaUrl}
          fileName={previewMediaName}
          onClose={() => setPreviewMediaUrl(null)}
        />
      )}

      {/* Group Info Modal */}
      {showGroupInfo && activeChat.isGroup && (
        <GroupInfoModal
          chat={activeChat}
          onClose={() => setShowGroupInfo(false)}
          onOpenUserProfile={(uid) => {
            setShowGroupInfo(false);
            setSelectedContactId(uid);
          }}
        />
      )}

      {/* Contact Profile Modal */}
      {selectedContactId && (
        <ContactProfileModal
          userId={selectedContactId}
          onClose={() => setSelectedContactId(null)}
        />
      )}
    </main>
  );
};
