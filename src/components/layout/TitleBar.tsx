import React from 'react';
import { Terminal, Minus, Square, X, Zap, ShieldCheck } from 'lucide-react';
import { tauriApi } from '@/lib/tauri-api';

interface TitleBarProps {
  onQuickConnect: () => void;
  onOpenBackup: () => void;
  activeCount: number;
}

export const TitleBar: React.FC<TitleBarProps> = ({
  onQuickConnect,
  onOpenBackup,
  activeCount,
}) => {
  const handleMinimize = () => tauriApi.minimizeWindow();
  const handleMaximize = () => tauriApi.maximizeWindow();
  const handleClose = () => tauriApi.closeWindow();

  return (
    <div className="h-10 bg-[#12151e] border-b border-white/[0.06] flex items-center justify-between px-3 select-none app-drag-region z-50">
      {/* Brand & Identity */}
      <div className="flex items-center space-x-3 app-no-drag">
        <div className="flex items-center space-x-2">
          <div className="w-6 h-6 rounded-md bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-indigo-500/20">
            <Terminal className="w-3.5 h-3.5 text-white" />
          </div>
          <span className="font-bold text-sm tracking-wide bg-gradient-to-r from-white via-slate-200 to-slate-400 bg-clip-text text-transparent">
            Nexus<span className="text-indigo-400 font-extrabold">SSH</span>
          </span>
        </div>

        {activeCount > 0 && (
          <div className="flex items-center space-x-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-medium">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>{activeCount} {activeCount === 1 ? 'session' : 'sessions'}</span>
          </div>
        )}
      </div>

      {/* Quick Action Buttons */}
      <div className="flex items-center space-x-2 app-no-drag">
        <button
          onClick={onQuickConnect}
          className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-indigo-600/15 hover:bg-indigo-600/25 border border-indigo-500/30 text-indigo-300 hover:text-indigo-200 text-xs font-medium transition-all"
          title="Quick Connect to SSH Server"
        >
          <Zap className="w-3.5 h-3.5 text-indigo-400" />
          <span>Quick Connect</span>
        </button>

        <button
          onClick={onOpenBackup}
          className="flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] text-slate-300 hover:text-white text-xs font-medium transition-all"
          title="Encrypted Backup & Restore"
        >
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Secure Backup</span>
        </button>
      </div>

      {/* Window Controls */}
      <div className="flex items-center space-x-1 app-no-drag">
        <button
          onClick={handleMinimize}
          className="w-8 h-7 flex items-center justify-center rounded text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
          title="Minimize"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={handleMaximize}
          className="w-8 h-7 flex items-center justify-center rounded text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
          title="Maximize"
        >
          <Square className="w-3 h-3" />
        </button>
        <button
          onClick={handleClose}
          className="w-8 h-7 flex items-center justify-center rounded text-slate-400 hover:text-white hover:bg-rose-600/80 transition-colors"
          title="Close"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
