import React, { useRef, useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { useTheme } from '../../contexts/ThemeContext';
import { Avatar } from '../common/Avatar';
import { api } from '../../services/api';
import {
  X,
  Camera,
  ShieldCheck,
  Moon,
  Sun,
  LogOut,
  Mail,
  Briefcase,
  BadgeAlert,
  CheckCircle,
} from 'lucide-react';

interface ProfileModalProps {
  onClose: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({ onClose }) => {
  const { user, updateUser, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isUploading, setIsUploading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!user) return null;

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      setErrorMsg(null);
      const res = await api.uploadAvatar(file);
      updateUser(res.user);
      setSuccessMsg('Аватар успешно обновлен!');
      setTimeout(() => setSuccessMsg(null), 3000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Ошибка загрузки аватара');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-6 py-4">
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">
            Профиль сотрудника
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
          {successMsg && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 p-3 text-xs text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
              <CheckCircle className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-600 dark:text-red-400 border border-red-200 dark:border-red-800">
              {errorMsg}
            </div>
          )}

          {/* Avatar Section */}
          <div className="flex flex-col items-center">
            <div className="relative group">
              <Avatar
                name={user.fullName}
                avatarUrl={user.avatarUrl}
                size="xl"
                className="ring-4 ring-emerald-500/20"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="absolute bottom-0 right-0 rounded-full bg-emerald-600 p-2 text-white shadow-md hover:bg-emerald-700 transition-all focus:outline-none"
                title="Изменить фото профиля"
              >
                <Camera className="h-4 w-4" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarChange}
              />
            </div>
            <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white text-center">
              {user.fullName}
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-3 py-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 mt-1">
              ООО «Агроноут»
            </span>
          </div>

          {/* Details */}
          <div className="space-y-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 p-4 border border-slate-200/60 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-slate-400 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Корпоративный Email</p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200 truncate">{user.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Briefcase className="h-4 w-4 text-slate-400 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Должность</p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{user.position}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <BadgeAlert className="h-4 w-4 text-slate-400 shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[11px] text-slate-500 dark:text-slate-400">Роль в системе</p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{user.role}</p>
              </div>
            </div>
          </div>

          {/* Security & 2FA Info */}
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/50 dark:bg-emerald-950/20 p-3.5 flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Двухфакторная защита активна (2FA)
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                Стандарт TOTP RFC 6238 через мобильное приложение <strong>Яндекс Ключ</strong>.
              </p>
            </div>
          </div>

          {/* Settings & Controls */}
          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between py-1">
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300 flex items-center gap-2">
                {theme === 'dark' ? <Moon className="h-4 w-4 text-amber-400" /> : <Sun className="h-4 w-4 text-amber-500" />}
                Тема оформления
              </span>
              <button
                type="button"
                onClick={toggleTheme}
                className="rounded-lg bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
              >
                {theme === 'dark' ? 'Тёмная (активна)' : 'Светлая (активна)'}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                logout();
              }}
              className="w-full flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 border border-transparent hover:border-red-200 dark:hover:border-red-900 transition-colors"
            >
              <LogOut className="h-4 w-4" />
              Выйти из учетной записи
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
