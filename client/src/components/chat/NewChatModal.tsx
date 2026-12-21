import React, { useEffect, useState } from 'react';
import { api } from '../../services/api';
import { User } from '../../types';
import { Avatar } from '../common/Avatar';
import { useChat } from '../../contexts/ChatContext';
import { X, Search, Shield, Users, User as UserIcon, Check, Lock } from 'lucide-react';

interface NewChatModalProps {
  onClose: () => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({ onClose }) => {
  const { selectChat, refreshChats } = useChat();

  const [isGroup, setIsGroup] = useState(false);
  const [isConfidential, setIsConfidential] = useState(false);
  const [groupName, setGroupName] = useState('');
  const [description, setDescription] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  const [users, setUsers] = useState<User[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadEmployees() {
      try {
        setLoadingUsers(true);
        const res = await api.searchUsers(searchQuery);
        setUsers(res.users);
      } catch (err: any) {
        console.error('Failed to load users:', err);
      } finally {
        setLoadingUsers(false);
      }
    }

    const timer = setTimeout(loadEmployees, 250);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const toggleSelectUser = (id: string) => {
    if (!isGroup) {
      setSelectedUserIds([id]);
    } else {
      setSelectedUserIds((prev) =>
        prev.includes(id) ? prev.filter((uid) => uid !== id) : [...prev, id]
      );
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (selectedUserIds.length === 0) {
      setError('Выберите хотя бы одного собеседника');
      return;
    }

    if (isGroup && !groupName.trim()) {
      setError('Укажите название группы');
      return;
    }

    try {
      setCreating(true);
      const res = await api.createChat({
        name: isGroup ? groupName.trim() : undefined,
        description: isGroup ? description.trim() : undefined,
        participantIds: selectedUserIds,
        isGroup,
        isConfidential,
      });

      await refreshChats();
      await selectChat(res.chat.id);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Ошибка создания чата');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            {isGroup ? <Users className="h-5 w-5 text-emerald-600" /> : <UserIcon className="h-5 w-5 text-emerald-600" />}
            Создать новый чат
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleCreate} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800">
              {error}
            </div>
          )}

          {/* Chat Type Segment */}
          <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => {
                setIsGroup(false);
                setSelectedUserIds((prev) => prev.slice(0, 1));
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${
                !isGroup
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Личное сообщение (1-на-1)
            </button>
            <button
              type="button"
              onClick={() => setIsGroup(true)}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all ${
                isGroup
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              Групповой канал
            </button>
          </div>

          {/* Confidential Mode Switch */}
          <div
            onClick={() => setIsConfidential(!isConfidential)}
            className={`cursor-pointer rounded-xl border p-3.5 transition-all flex items-start gap-3 select-none ${
              isConfidential
                ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/40 ring-1 ring-emerald-500/30'
                : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
            }`}
          >
            <div
              className={`rounded-lg p-2 shrink-0 ${
                isConfidential
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
              }`}
            >
              <Lock className="h-4 w-4" />
            </div>
            <div className="flex-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  Конфиденциальный режим (AES-256)
                </span>
                <input
                  type="checkbox"
                  checked={isConfidential}
                  onChange={() => {}}
                  className="rounded text-emerald-600 focus:ring-emerald-500"
                />
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                Шифрование сообщений симметричным алгоритмом AES-256-GCM в базе данных. Запрет на копирование в буфер обмена и запрет пересылки.
              </p>
            </div>
          </div>

          {/* Group Name & Description */}
          {isGroup && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Название группы *
                </label>
                <input
                  type="text"
                  required
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Например: Проект Точные Поля — Участок №5"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Описание (необязательно)
                </label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Цели и задачи рабочей группы"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {/* Employee search */}
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              {isGroup ? 'Выберите участников организации:' : 'Выберите собеседника:'}
            </label>
            <div className="relative mb-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск по имени или должности..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 pl-9 pr-3 py-2 text-xs focus:border-emerald-500 focus:outline-none text-slate-900 dark:text-white"
              />
            </div>

            {/* List */}
            <div className="max-h-48 overflow-y-auto space-y-1 rounded-lg border border-slate-200 dark:border-slate-800 p-1">
              {loadingUsers ? (
                <p className="text-center py-4 text-xs text-slate-400">Поиск сотрудников...</p>
              ) : users.length === 0 ? (
                <p className="text-center py-4 text-xs text-slate-400">Сотрудники не найдены</p>
              ) : (
                users.map((u) => {
                  const isSelected = selectedUserIds.includes(u.id);
                  return (
                    <div
                      key={u.id}
                      onClick={() => toggleSelectUser(u.id)}
                      className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar name={u.fullName} avatarUrl={u.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold truncate">{u.fullName}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {u.position}
                          </p>
                        </div>
                      </div>
                      <div
                        className={`h-4 w-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-300 dark:border-slate-600'
                        }`}
                      >
                        {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="pt-2 flex justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={creating || selectedUserIds.length === 0}
              className="rounded-lg bg-emerald-600 hover:bg-emerald-700 px-5 py-2 text-xs font-semibold text-white shadow-sm transition-all disabled:opacity-50"
            >
              {creating ? 'Создание...' : isGroup ? 'Создать группу' : 'Начать диалог'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
