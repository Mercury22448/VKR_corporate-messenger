import React, { useState } from 'react';
import { useChat } from '../../contexts/ChatContext';
import { Avatar } from '../common/Avatar';
import { X, Send, Lock, Users, AlertTriangle } from 'lucide-react';

interface ForwardModalProps {
  messageIds: string[];
  onClose: () => void;
}

export const ForwardModal: React.FC<ForwardModalProps> = ({ messageIds, onClose }) => {
  const { chats, forwardMessages, selectChat } = useChat();
  const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
  const [forwarding, setForwarding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleForward = async () => {
    if (!selectedChatId) return;

    try {
      setForwarding(true);
      setError(null);
      await forwardMessages(selectedChatId, messageIds);
      await selectChat(selectedChatId);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Ошибка пересылки сообщений');
    } finally {
      setForwarding(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Переслать сообщение ({messageIds.length})
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <p className="text-xs text-slate-500 dark:text-slate-400">
            Выберите чат, в который хотите переслать сообщение:
          </p>

          <div className="max-h-60 overflow-y-auto space-y-1.5 rounded-lg border border-slate-200 dark:border-slate-800 p-1">
            {chats.map((c) => {
              const isSelected = selectedChatId === c.id;
              const title = c.isGroup ? c.name || 'Групповой чат' : c.otherUser?.fullName || 'Собеседник';

              return (
                <div
                  key={c.id}
                  onClick={() => setSelectedChatId(c.id)}
                  className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500'
                      : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar
                      name={title}
                      avatarUrl={c.isGroup ? c.avatarUrl : c.otherUser?.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold truncate">{title}</span>
                        {c.isConfidential && (
                          <span title="Конфиденциальный">
                            <Lock className="h-3 w-3 text-emerald-600 shrink-0" />
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400">
                        {c.isGroup ? `${c.members.length} уч.` : c.otherUser?.position}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              Отмена
            </button>
            <button
              type="button"
              disabled={!selectedChatId || forwarding}
              onClick={handleForward}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-4 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50 transition-all"
            >
              <Send className="h-3.5 w-3.5" />
              {forwarding ? 'Пересылка...' : 'Переслать'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
