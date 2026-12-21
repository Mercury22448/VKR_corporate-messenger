import React, { useState, useEffect } from 'react';
import { api } from '../../services/api';
import { Message } from '../../types';
import { useChat } from '../../contexts/ChatContext';
import { Avatar } from '../common/Avatar';
import { X, Search, MessageSquare, Lock, Calendar } from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';

interface SearchModalProps {
  initialChatId?: string;
  onClose: () => void;
}

export const SearchModal: React.FC<SearchModalProps> = ({ initialChatId, onClose }) => {
  const { selectChat } = useChat();
  const [query, setQuery] = useState('');
  const [searchInCurrentOnly, setSearchInCurrentOnly] = useState(Boolean(initialChatId));
  const [results, setResults] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        const res = await api.searchMessages(
          query.trim(),
          searchInCurrentOnly ? initialChatId : undefined
        );
        setResults(res.messages);
      } catch (err) {
        console.error('Search messages error:', err);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query, searchInCurrentOnly, initialChatId]);

  const handleSelectMessage = async (msg: Message) => {
    await selectChat(msg.chatId);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Search className="h-5 w-5 text-emerald-600" />
            Поиск сообщений
          </h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="relative">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Введите текст сообщения или имя файла..."
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800/60 pl-10 pr-4 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 text-slate-900 dark:text-white"
            />
          </div>

          {initialChatId && (
            <div className="flex items-center gap-2">
              <input
                id="searchScope"
                type="checkbox"
                checked={searchInCurrentOnly}
                onChange={(e) => setSearchInCurrentOnly(e.target.checked)}
                className="rounded text-emerald-600 focus:ring-emerald-500"
              />
              <label htmlFor="searchScope" className="text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                Искать только в текущем открытом чате
              </label>
            </div>
          )}

          {/* Results */}
          <div className="max-h-80 overflow-y-auto space-y-2 rounded-xl border border-slate-200 dark:border-slate-800 p-2">
            {loading ? (
              <p className="text-center py-6 text-xs text-slate-400">Поиск по базе данных...</p>
            ) : results.length === 0 ? (
              <p className="text-center py-6 text-xs text-slate-400">
                {query.trim() ? 'Совпадений не найдено' : 'Начните вводить текст для поиска'}
              </p>
            ) : (
              results.map((msg) => (
                <div
                  key={msg.id}
                  onClick={() => handleSelectMessage(msg)}
                  className="rounded-lg p-3 border border-slate-100 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {msg.sender.fullName}
                      </span>
                      {msg.isEncrypted && (
                        <span className="flex items-center gap-0.5 text-[10px] text-emerald-600 dark:text-emerald-400">
                          <Lock className="h-2.5 w-2.5" /> AES-256
                        </span>
                      )}
                    </div>
                    <span className="text-[11px]">
                      {format(new Date(msg.createdAt), 'dd MMM yyyy, HH:mm', { locale: ru })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 dark:text-slate-300 line-clamp-2">
                    {msg.content}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
