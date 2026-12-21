import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { User } from '../../types';
import { Avatar } from '../common/Avatar';
import { useAuth } from '../../contexts/AuthContext';
import { useChat } from '../../contexts/ChatContext';
import {
  X,
  Mail,
  Briefcase,
  BadgeAlert,
  MessageSquare,
  Lock,
  Calendar,
  CheckCircle,
} from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

interface ContactProfileModalProps {
  userId: string;
  initialUser?: Partial<User> | null;
  onClose: () => void;
}

export const ContactProfileModal: React.FC<ContactProfileModalProps> = ({
  userId,
  initialUser,
  onClose,
}) => {
  const { user: currentUser } = useAuth();
  const { selectChat, refreshChats, onlineUsers } = useChat();

  const [profile, setProfile] = useState<User | null>((initialUser as User) || null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadUser() {
      try {
        setLoading(true);
        const res = await api.getUser(userId);
        setProfile(res.user);
      } catch (err: any) {
        console.error('Failed to load user profile:', err);
        setError('Не удалось загрузить данные профиля');
      } finally {
        setLoading(false);
      }
    }
    loadUser();
  }, [userId]);

  const isSelf = currentUser?.id === userId;
  const isOnline = onlineUsers.has(userId) || Boolean(profile?.isOnline);

  const handleOpenDirectChat = async (isConfidential = false) => {
    if (!profile) return;
    try {
      setActionLoading(true);
      const res = await api.createChat({
        participantIds: [profile.id],
        isGroup: false,
        isConfidential,
      });
      await refreshChats();
      await selectChat(res.chat.id);
      onClose();
    } catch (err: any) {
      console.error('Failed to open chat:', err);
      setError(err.message || 'Ошибка открытия чата');
    } finally {
      setActionLoading(false);
    }
  };

  const formatLastSeen = (dateStr?: string) => {
    if (!dateStr) return 'недавно';
    try {
      return format(new Date(dateStr), 'dd MMMM в HH:mm', { locale: ru });
    } catch {
      return 'недавно';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Карточка сотрудника
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {error && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800">
              {error}
            </div>
          )}

          {/* Avatar & Name */}
          <div className="flex flex-col items-center text-center">
            <Avatar
              name={profile?.fullName || 'Сотрудник'}
              avatarUrl={profile?.avatarUrl}
              size="xl"
              showOnlineStatus
              isOnline={isOnline}
              className="ring-4 ring-emerald-500/20 mb-3"
            />
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">
              {profile?.fullName || (loading ? 'Загрузка...' : 'Сотрудник')}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-3 py-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                ООО «Агроноут»
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  isOnline
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-400'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
                {isOnline ? 'В сети' : `Был(а) в сети ${formatLastSeen(profile?.lastSeen)}`}
              </span>
            </div>
          </div>

          {/* Details */}
          <div className="space-y-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 border border-slate-200/60 dark:border-slate-800 text-left">
            <div className="flex items-center gap-3">
              <Briefcase className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Должность</p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {profile?.position || '—'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Корпоративный Email</p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 select-all">
                  {profile?.email || '—'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <BadgeAlert className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Роль в системе</p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {profile?.role || 'Сотрудник'}
                </p>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          {!isSelf && (
            <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                disabled={actionLoading}
                onClick={() => handleOpenDirectChat(false)}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2.5 px-4 text-sm font-semibold text-white shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
              >
                <MessageSquare className="h-4 w-4" />
                {actionLoading ? 'Открытие диалога...' : 'Написать в личку'}
              </button>

              <button
                type="button"
                disabled={actionLoading}
                onClick={() => handleOpenDirectChat(true)}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 py-2 px-4 text-xs font-semibold text-slate-700 dark:text-slate-300 transition-colors"
              >
                <Lock className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Начать конфиденциальный чат (AES-256)
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
