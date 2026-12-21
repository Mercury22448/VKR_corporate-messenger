import React, { useState } from 'react';
import { Chat, User } from '../../types';
import { Avatar } from '../common/Avatar';
import { useAuth } from '../../contexts/AuthContext';
import { useChat } from '../../contexts/ChatContext';
import { api } from '../../services/api';
import {
  X,
  Users,
  Shield,
  Lock,
  MessageSquare,
  Search,
  Crown,
  FileText,
  Calendar,
} from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

interface GroupInfoModalProps {
  chat: Chat;
  onClose: () => void;
  onOpenUserProfile: (userId: string) => void;
}

export const GroupInfoModal: React.FC<GroupInfoModalProps> = ({
  chat,
  onClose,
  onOpenUserProfile,
}) => {
  const { user: currentUser } = useAuth();
  const { selectChat, refreshChats, onlineUsers } = useChat();
  const [searchQuery, setSearchQuery] = useState('');
  const [openingChatWith, setOpeningChatWith] = useState<string | null>(null);

  const handleOpenDirectChat = async (targetUser: User) => {
    try {
      setOpeningChatWith(targetUser.id);
      const res = await api.createChat({
        participantIds: [targetUser.id],
        isGroup: false,
        isConfidential: false,
      });
      await refreshChats();
      await selectChat(res.chat.id);
      onClose();
    } catch (err) {
      console.error('Failed to open direct chat:', err);
    } finally {
      setOpeningChatWith(null);
    }
  };

  const filteredMembers = (chat.members || []).filter((m) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      m.user.fullName.toLowerCase().includes(q) ||
      (m.user.position && m.user.position.toLowerCase().includes(q))
    );
  });

  const formattedDate = chat.createdAt
    ? format(new Date(chat.createdAt), 'dd MMMM yyyy', { locale: ru })
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Информация о группе
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="overflow-y-auto p-6 space-y-6 flex-1">
          {/* Group Overview Banner */}
          <div className="flex flex-col items-center text-center">
            <Avatar
              name={chat.name || 'Группа'}
              avatarUrl={chat.avatarUrl}
              size="lg"
              className="h-20 w-20 text-xl font-bold shadow-md shadow-emerald-500/10 mb-3"
            />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-tight">
              {chat.name || 'Групповой чат'}
            </h3>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 dark:bg-slate-800 px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-300">
                <Users className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                {chat.members.length} {chat.members.length === 1 ? 'участник' : 'участников'}
              </span>

              {chat.isConfidential ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 px-3 py-1 text-xs font-semibold text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                  <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  Шифрование AES-256
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 dark:bg-blue-950/50 px-3 py-1 text-xs font-semibold text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  <Shield className="h-3.5 w-3.5 text-blue-500" />
                  Корпоративный канал
                </span>
              )}
            </div>
          </div>

          {/* Description Block */}
          {chat.description && (
            <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4 border border-slate-200/80 dark:border-slate-800">
              <div className="flex items-center gap-2 mb-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
                <FileText className="h-3.5 w-3.5 text-emerald-600" />
                <span>Описание / Цель канала</span>
              </div>
              <p className="text-xs text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                {chat.description}
              </p>
            </div>
          )}

          {/* Members Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Список участников ({chat.members.length})
              </h4>
            </div>

            {/* Member search if more than 3 members */}
            {chat.members.length > 3 && (
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Поиск по участникам группы..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                />
              </div>
            )}

            <div className="divide-y divide-slate-100 dark:divide-slate-800/60 max-h-60 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
              {filteredMembers.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">Сотрудники не найдены</p>
              ) : (
                filteredMembers.map((member) => {
                  const isCurrent = currentUser?.id === member.userId;
                  const isOnline = onlineUsers.has(member.userId) || Boolean(member.user.isOnline);
                  const isAdmin = member.role === 'ADMIN';

                  return (
                    <div
                      key={member.id}
                      className="p-3 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                    >
                      <div
                        className="flex items-center gap-3 min-w-0 cursor-pointer group flex-1"
                        onClick={() => onOpenUserProfile(member.userId)}
                        title="Открыть профиль сотрудника"
                      >
                        <Avatar
                          name={member.user.fullName}
                          avatarUrl={member.user.avatarUrl}
                          size="md"
                          showOnlineStatus
                          isOnline={isOnline}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors truncate">
                              {member.user.fullName}
                            </span>
                            {isCurrent && (
                              <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-1.5 py-0.2 rounded">
                                (Вы)
                              </span>
                            )}
                            {isAdmin && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/60 px-1.5 py-0.2 rounded border border-amber-200 dark:border-amber-800/50">
                                <Crown className="h-2.5 w-2.5" />
                                Администратор
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {member.user.position || 'Сотрудник ООО «Агроноут»'}
                          </p>
                        </div>
                      </div>

                      {/* Action: direct chat */}
                      {!isCurrent && (
                        <button
                          type="button"
                          onClick={() => handleOpenDirectChat(member.user)}
                          disabled={openingChatWith === member.userId}
                          className="ml-2 flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800/60 transition-colors shrink-0"
                          title="Написать личное сообщение"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          <span>Написать</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Creation date footer */}
          {formattedDate && (
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
              <Calendar className="h-3.5 w-3.5" />
              <span>Группа создана: {formattedDate}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
