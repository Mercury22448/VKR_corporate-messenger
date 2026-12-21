import React, { useState, useEffect } from 'react';
import { BASE_URL } from '../../services/api';

interface AvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  isOnline?: boolean;
  showOnlineStatus?: boolean;
  className?: string;
  onClick?: (e: React.MouseEvent) => void;
}

export const Avatar: React.FC<AvatarProps> = ({
  name,
  avatarUrl,
  size = 'md',
  isOnline = false,
  showOnlineStatus = false,
  className = '',
  onClick,
}) => {
  const [hasError, setHasError] = useState(false);

  // When avatarUrl changes, immediately reset error state
  useEffect(() => {
    setHasError(false);
  }, [avatarUrl]);

  const sizeClasses = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-12 h-12 text-base',
    xl: 'w-16 h-16 text-xl',
  };

  const statusSizeClasses = {
    sm: 'w-2.5 h-2.5 border',
    md: 'w-3 h-3 border-2',
    lg: 'w-3.5 h-3.5 border-2',
    xl: 'w-4 h-4 border-2',
  };

  // Generate clean initials consisting ONLY of letters (Cyrillic or Latin)
  // First letters of first 2 words (e.g. "Смирнова Елена" -> "СЕ"), or first 2 letters if 1 word
  const getInitials = (str: string): string => {
    if (!str) return 'АГ';
    const cleaned = str
      .replace(/[«»""''`„“”]/g, '')
      .replace(/[^\p{L}\s]/gu, '') // Keep only letters and whitespace
      .trim();

    const words = cleaned.split(/\s+/).filter((w) => w.length > 0);
    if (words.length === 0) return 'АГ';
    if (words.length === 1) {
      return words[0].slice(0, 2).toUpperCase();
    }
    return (words[0][0] + words[1][0]).toUpperCase();
  };

  const initials = getInitials(name);

  // Deterministic color gradient based on name
  const getGradient = (str: string) => {
    const gradients = [
      'from-emerald-500 to-green-700',
      'from-teal-500 to-emerald-700',
      'from-green-600 to-teal-800',
      'from-emerald-600 to-lime-700',
      'from-cyan-600 to-blue-700',
      'from-blue-600 to-indigo-700',
    ];
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    return gradients[Math.abs(hash) % gradients.length];
  };

  const resolvedAvatarUrl = avatarUrl && typeof avatarUrl === 'string' && avatarUrl.trim() !== ''
    ? avatarUrl.startsWith('http')
      ? avatarUrl
      : `${BASE_URL}${avatarUrl}`
    : null;

  // Render photo only if resolvedAvatarUrl exists and has not encountered an error
  const shouldRenderImage = Boolean(resolvedAvatarUrl && !hasError);

  return (
    <div
      onClick={onClick}
      className={`relative inline-block select-none shrink-0 ${
        onClick ? 'cursor-pointer hover:opacity-90 active:scale-95 transition-all' : ''
      } ${className}`}
    >
      {shouldRenderImage ? (
        <img
          key={resolvedAvatarUrl!}
          src={resolvedAvatarUrl!}
          alt={name}
          className={`${sizeClasses[size]} rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700`}
          onError={() => {
            setHasError(true);
          }}
        />
      ) : (
        <div
          className={`${sizeClasses[size]} rounded-full bg-gradient-to-br ${getGradient(
            name
          )} flex items-center justify-center font-bold text-white shadow-sm ring-1 ring-white/20`}
        >
          {initials}
        </div>
      )}

      {showOnlineStatus && (
        <span
          className={`absolute bottom-0 right-0 rounded-full border-white dark:border-slate-900 ${
            statusSizeClasses[size]
          } ${isOnline ? 'bg-emerald-500' : 'bg-slate-400'}`}
          title={isOnline ? 'В сети' : 'Не в сети'}
        />
      )}
    </div>
  );
};
