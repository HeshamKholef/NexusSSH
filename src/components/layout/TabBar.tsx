import React from 'react';
import { Server as ServerIcon, Terminal, FolderGit2, X, Plus } from 'lucide-react';
import { SessionTab } from '../../types';

interface TabBarProps {
  tabs: SessionTab[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string, e: React.MouseEvent) => void;
  onNewConnection: () => void;
}

export const TabBar: React.FC<TabBarProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewConnection,
}) => {
  return (
    <div className="h-9 bg-[#11131a] border-b border-white/[0.06] flex items-center px-2 space-x-1 overflow-x-auto select-none no-scrollbar">
      {/* Dashboard Tab */}
      <button
        onClick={() => onSelectTab('dashboard')}
        className={`flex items-center space-x-2 px-3 py-1.5 rounded-t-md text-xs font-medium transition-all ${
          activeTabId === 'dashboard'
            ? 'bg-[#181c26] text-white border-b-2 border-indigo-500 shadow-sm'
            : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]'
        }`}
      >
        <ServerIcon className="w-3.5 h-3.5 text-indigo-400" />
        <span>Servers</span>
      </button>

      {/* Dynamic Session Tabs */}
      {tabs.map((tab) => {
        const isActive = activeTabId === tab.id;
        let statusDotColor = 'bg-slate-500';
        if (tab.status === 'connected') statusDotColor = 'bg-emerald-400 status-dot-connected';
        if (tab.status === 'connecting') statusDotColor = 'bg-amber-400 animate-ping';
        if (tab.status === 'error') statusDotColor = 'bg-rose-500';

        return (
          <div
            key={tab.id}
            onClick={() => onSelectTab(tab.id)}
            className={`group relative flex items-center space-x-2 px-3 py-1.5 rounded-t-md text-xs font-medium cursor-pointer transition-all border-r border-white/[0.03] ${
              isActive
                ? 'bg-[#181c26] text-white border-b-2 border-indigo-500 shadow-sm'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]'
            }`}
          >
            <div className="flex items-center space-x-1.5">
              <span className={`w-2 h-2 rounded-full ${statusDotColor}`}></span>
              {tab.mode === 'terminal' ? (
                <Terminal className="w-3.5 h-3.5 text-indigo-400" />
              ) : (
                <FolderGit2 className="w-3.5 h-3.5 text-cyan-400" />
              )}
            </div>

            <span className="truncate max-w-[130px]">{tab.title}</span>

            <span className="text-[10px] px-1 py-0.2 rounded bg-white/[0.06] text-slate-400 uppercase font-mono">
              {tab.mode}
            </span>

            <button
              onClick={(e) => onCloseTab(tab.id, e)}
              className="p-0.5 rounded-full text-slate-500 hover:text-white hover:bg-white/[0.12] transition-colors ml-1"
              title="Close Tab"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        );
      })}

      {/* Quick Add Connection Button */}
      <button
        onClick={onNewConnection}
        className="w-7 h-7 flex items-center justify-center rounded-md text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
        title="New Connection"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
};
