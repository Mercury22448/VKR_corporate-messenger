import React, { useState, useEffect, useRef } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Download, X } from 'lucide-react';

interface MediaViewerModalProps {
  url: string;
  onClose: () => void;
  fileName?: string;
}

export const MediaViewerModal: React.FC<MediaViewerModalProps> = ({
  url,
  onClose,
  fileName = 'image.png',
}) => {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });

  const containerRef = useRef<HTMLDivElement>(null);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        zoomIn();
      } else if (e.key === '-') {
        zoomOut();
      } else if (e.key === '0') {
        resetZoom();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    if (e.deltaY < 0) {
      zoomIn();
    } else {
      zoomOut();
    }
  };

  const zoomIn = () => {
    setScale((prev) => Math.min(Number((prev + 0.25).toFixed(2)), 5));
  };

  const zoomOut = () => {
    setScale((prev) => {
      const next = Math.max(Number((prev - 0.25).toFixed(2)), 0.5);
      if (next <= 1) {
        setPosition({ x: 0, y: 0 });
      }
      return next;
    });
  };

  const resetZoom = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  const handleMouseDown = (e: React.MouseEvent) => {
    if (scale <= 1) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || scale <= 1) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleDoubleClick = () => {
    if (scale === 1) {
      setScale(2);
    } else {
      resetZoom();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black/90 backdrop-blur-md select-none animate-in fade-in duration-150"
      onWheel={handleWheel}
      onMouseUp={handleMouseUp}
    >
      {/* Top Bar */}
      <div className="w-full flex items-center justify-between px-6 py-4 z-10 bg-gradient-to-b from-black/70 to-transparent">
        <span className="text-xs font-medium text-slate-300 truncate max-w-md">
          {fileName}
        </span>

        <button
          onClick={onClose}
          className="rounded-full bg-white/10 hover:bg-white/20 p-2 text-white transition-colors"
          title="Закрыть (Esc)"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Main image area */}
      <div
        ref={containerRef}
        className={`flex-1 w-full flex items-center justify-center overflow-hidden p-4 ${
          scale > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-default'
        }`}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onDoubleClick={handleDoubleClick}
      >
        <img
          src={url}
          alt={fileName}
          draggable={false}
          style={{
            transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
            transition: isDragging ? 'none' : 'transform 0.15s ease-out',
          }}
          className="max-h-[80vh] max-w-[90vw] object-contain rounded-lg shadow-2xl pointer-events-auto"
        />
      </div>

      {/* Floating Control Toolbar */}
      <div className="mb-6 z-10 flex items-center gap-2 rounded-2xl bg-slate-900/90 border border-slate-700/80 px-4 py-2 shadow-2xl backdrop-blur-md text-white">
        <button
          type="button"
          onClick={zoomOut}
          disabled={scale <= 0.5}
          className="p-2 rounded-xl hover:bg-white/10 disabled:opacity-30 transition-colors"
          title="Уменьшить (-)"
        >
          <ZoomOut className="h-4 w-4" />
        </button>

        <span className="w-16 text-center text-xs font-semibold tabular-nums text-emerald-400">
          {Math.round(scale * 100)}%
        </span>

        <button
          type="button"
          onClick={zoomIn}
          disabled={scale >= 5}
          className="p-2 rounded-xl hover:bg-white/10 disabled:opacity-30 transition-colors"
          title="Приблизить (+)"
        >
          <ZoomIn className="h-4 w-4" />
        </button>

        <div className="h-4 w-px bg-slate-700 mx-1" />

        <button
          type="button"
          onClick={resetZoom}
          className="p-2 rounded-xl hover:bg-white/10 transition-colors text-slate-300 hover:text-white"
          title="Сбросить масштаб (100%)"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <a
          href={url}
          download={fileName}
          target="_blank"
          rel="noopener noreferrer"
          className="p-2 rounded-xl hover:bg-white/10 transition-colors text-slate-300 hover:text-white"
          title="Скачать оригинал"
        >
          <Download className="h-4 w-4" />
        </a>
      </div>
    </div>
  );
};
