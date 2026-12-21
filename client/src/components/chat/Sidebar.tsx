import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useChat } from '../../contexts/ChatContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Avatar } from '../common/Avatar';
import {
  Plus,
  Search,
  Lock,
  Moon,
  Sun,
  Shield,
  Users,
  Settings,
  Sparkles,
} from 'lucide-react';
import { format, isToday, isYesterday } from 'date-fns';
import { ru } from 'date-fns/locale';

interface SidebarProps {
  onOpenNewChat: () => void;
  onOpenProfile: () => void;
  onOpenSearch: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  onOpenNewChat,
  onOpenProfile,
  onOpenSearch,
}) => {
  const { user } = useAuth();
  const { chats, activeChat, selectChat, isLoadingChats } = useChat();
  const { theme, toggleTheme } = useTheme();

  const [filterQuery, setFilterQuery] = useState('');

  const formatMessageTime = (dateStr?: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    if (isToday(date)) {
      return format(date, 'HH:mm');
    }
    if (isYesterday(date)) {
      return 'Вчера';
    }
    return format(date, 'd MMM', { locale: ru });
  };

  const filteredChats = chats
    .slice()
    .sort((a, b) => {
      const timeA = new Date(a.lastMessage?.createdAt || a.updatedAt).getTime();
      const timeB = new Date(b.lastMessage?.createdAt || b.updatedAt).getTime();
      return timeB - timeA;
    })
    .filter((c) => {
      if (!filterQuery.trim()) return true;
      const q = filterQuery.toLowerCase();
      const title = c.isGroup ? c.name || '' : c.otherUser?.fullName || '';
      const lastMsg = c.lastMessage?.content || '';
      const position = c.otherUser?.position || '';
      return (
        title.toLowerCase().includes(q) ||
        lastMsg.toLowerCase().includes(q) ||
        position.toLowerCase().includes(q)
      );
    });

  return (
    <aside className="w-80 md:w-96 flex flex-col h-full bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 select-none">
      {/* Top Header */}
      <div className="p-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-emerald-500 to-green-700 flex items-center justify-center shadow-md shadow-emerald-600/20 text-white font-black tracking-wider">
            🌱
          </div>
          <div>
            <h1 className="text-sm font-extrabold text-slate-900 dark:text-white leading-tight flex items-center gap-1.5">
              ООО «Агроноут»
            </h1>
            <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 tracking-wider uppercase">
              True Fields • On-Premise
            </p>
          </div>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            title="Переключить тему"
          >
            {theme === 'dark' ? <Moon className="h-4 w-4 text-amber-400" /> : <Sun className="h-4 w-4 text-amber-500" />}
          </button>

          <button
            type="button"
            onClick={onOpenSearch}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            title="Поиск сообщений"
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onOpenNewChat}
            className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all"
            title="Новый чат"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* Search Input Bar */}
      <div className="px-3 pt-3 pb-2">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Поиск по чатам и коллегам..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-800/70 pl-8 pr-3 py-1.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 transition-colors"
          />
        </div>
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto px-2 py-1 space-y-1">
        {isLoadingChats && chats.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-slate-400 text-xs">
            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-emerald-500 mb-2" />
            Загрузка диалогов...
          </div>
        ) : filteredChats.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-400">
            {filterQuery ? 'Ничего не найдено' : 'Нет активных диалогов'}
          </div>
        ) : (
          filteredChats.map((chat) => {
            const isActive = activeChat?.id === chat.id;
            const title = chat.isGroup
              ? chat.name || 'Групповой чат'
              : chat.otherUser?.fullName || 'Собеседник';
            const avatar = chat.isGroup ? chat.avatarUrl : chat.otherUser?.avatarUrl;
            const isOnline = !chat.isGroup && Boolean(chat.otherUser?.isOnline);
            const timeStr = formatMessageTime(chat.lastMessage?.createdAt || chat.updatedAt);

            return (
              <div
                key={chat.id}
                onClick={() => selectChat(chat.id)}
                className={`group relative flex items-center gap-3 p-2.5 rounded-xl cursor-pointer transition-all ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-700/20'
                    : 'hover:bg-slate-200/60 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
                }`}
              >
                {/* Avatar with online dot */}
                <Avatar
                  name={title}
                  avatarUrl={avatar}
                  size="md"
                  showOnlineStatus={!chat.isGroup}
                  isOnline={isOnline}
                  className="shrink-0"
                />

                {/* Details */}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between mb-0.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-xs font-bold truncate">
                        {title}
                      </span>
                      {chat.isConfidential && (
                        <span
                          title="Конфиденциальный чат (AES-256)"
                          className={`shrink-0 ${isActive ? 'text-emerald-100' : 'text-emerald-600 dark:text-emerald-400'}`}
                        >
                          <Lock className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                    {timeStr && (
                      <span
                        className={`text-[10px] shrink-0 ${
                          isActive ? 'text-emerald-100' : 'text-slate-400'
                        }`}
                      >
                        {timeStr}
                      </span>
                    )}
                  </div>

                  {/* Last message preview */}
                  <div className="flex items-center justify-between">
                    <p
                      className={`text-[11px] truncate ${
                        isActive
                          ? 'text-emerald-100 font-normal'
                          : 'text-slate-500 dark:text-slate-400 font-normal'
                      }`}
                    >
                      {chat.lastMessage ? (
                        <>
                          {chat.lastMessage.senderId === user?.id && 'Вы: '}
                          {chat.lastMessage.isEncrypted ? (
                            '🔒 ' + chat.lastMessage.content
                          ) : chat.lastMessage.content ? (
                            chat.lastMessage.content
                          ) : chat.lastMessage.attachments && chat.lastMessage.attachments.length > 0 ? (
                            '📎 Вложение'
                          ) : (
                            '...'
                          )}
                        </>
                      ) : (
                        <span className="italic opacity-70">Нет сообщений</span>
                      )}
                    </p>

                    {/* Unread badge */}
                    {Boolean(chat.unreadCount && chat.unreadCount > 0) && (
                      <span
                        className={`ml-1.5 shrink-0 rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                          isActive
                            ? 'bg-white text-emerald-700'
                            : 'bg-emerald-600 text-white'
                        }`}
                      >
                        {chat.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bottom User Bar */}
      {user && (
        <div className="p-3 border-t border-slate-200/80 dark:border-slate-800 bg-white/50 dark:bg-slate-900/50 flex items-center justify-between">
          <div
            onClick={onOpenProfile}
            className="flex items-center gap-2.5 min-w-0 cursor-pointer p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors flex-1"
          >
            <Avatar
              name={user.fullName}
              avatarUrl={user.avatarUrl}
              size="sm"
              showOnlineStatus
              isOnline
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {user.fullName}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                {user.position}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenProfile}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            title="Настройки профиля"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      )}
    </aside>
  );
};
