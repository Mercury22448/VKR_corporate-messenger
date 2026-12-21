import React, { useState } from 'react';
import { useAuth } from './contexts/AuthContext';
import { LoginModal } from './components/auth/LoginModal';
import { Sidebar } from './components/chat/Sidebar';
import { ChatArea } from './components/chat/ChatArea';
import { NewChatModal } from './components/chat/NewChatModal';
import { ProfileModal } from './components/profile/ProfileModal';
import { SearchModal } from './components/chat/SearchModal';
import { ForwardModal } from './components/chat/ForwardModal';
import { useChat } from './contexts/ChatContext';
import { Minus, X, Square } from 'lucide-react';

export const App: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const { activeChat } = useChat();

  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [forwardMessageIds, setForwardMessageIds] = useState<string[] | null>(null);

  // Electron window controls
  const isElectron = Boolean((window as any).desktopApi?.isElectron);

  const handleMinimize = () => {
    if (isElectron) {
      (window as any).desktopApi.minimizeToTray();
    }
  };

  const handleClose = () => {
    if (isElectron) {
      (window as any).desktopApi.closeWindow();
    }
  };

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-900 text-white">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500 mb-4" />
        <p className="text-sm font-semibold tracking-wide">Загрузка «Агроноут Мессенджер»...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <LoginModal />;
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-100 dark:bg-slate-950 font-sans">
      {/* Windows Desktop Title Bar (with draggable region in Electron) */}
      <div className="h-8 bg-slate-100 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between px-3 select-none text-xs text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span className="text-xs">🌱</span>
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            Агроноут Мессенджер
          </span>
          <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-medium">
            ООО «Агроноут» • True Fields
          </span>
        </div>

        {/* Windows style control buttons */}
        {isElectron && (
          <div className="flex items-center">
            <button
              onClick={handleMinimize}
              className="h-8 w-10 flex items-center justify-center hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white transition-colors"
              title="Свернуть в трей"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={handleClose}
              className="h-8 w-10 flex items-center justify-center hover:bg-red-600 hover:text-white text-slate-500 transition-colors"
              title="Закрыть"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main Workspace */}
      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          onOpenNewChat={() => setIsNewChatOpen(true)}
          onOpenProfile={() => setIsProfileOpen(true)}
          onOpenSearch={() => setIsSearchOpen(true)}
        />
        <ChatArea
          onOpenSearchInChat={() => setIsSearchOpen(true)}
          onForwardMessage={(msgId) => setForwardMessageIds([msgId])}
        />
      </div>

      {/* Modals */}
      {isNewChatOpen && <NewChatModal onClose={() => setIsNewChatOpen(false)} />}
      {isProfileOpen && <ProfileModal onClose={() => setIsProfileOpen(false)} />}
      {isSearchOpen && (
        <SearchModal
          initialChatId={activeChat?.id}
          onClose={() => setIsSearchOpen(false)}
        />
      )}
      {forwardMessageIds && (
        <ForwardModal
          messageIds={forwardMessageIds}
          onClose={() => setForwardMessageIds(null)}
        />
      )}
    </div>
  );
};
export default App;
