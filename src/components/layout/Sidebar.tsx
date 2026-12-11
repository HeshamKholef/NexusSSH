import React, { useState } from 'react';
import {
  Server,
  Star,
  Clock,
  Folder,
  KeyRound,
  Settings,
  Plus,
  ChevronDown,
  ChevronRight,
  FolderPlus,
} from 'lucide-react';
import { ServerGroup } from '../../types';
import { tauriApi } from '@/lib/tauri-api';

interface SidebarProps {
  currentView: string;
  onSelectView: (view: string) => void;
  serverCount: number;
  favoriteCount: number;
  groups: ServerGroup[];
  selectedGroupId?: string;
  onSelectGroup: (groupId?: string) => void;
  onAddGroup: () => void;
  keyCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onSelectView,
  serverCount,
  favoriteCount,
  groups,
  selectedGroupId,
  onSelectGroup,
  onAddGroup,
  keyCount,
}) => {
  const [groupsExpanded, setGroupsExpanded] = useState(true);

  return (
    <div className="w-60 bg-[#12151e] border-r border-white/[0.06] flex flex-col justify-between select-none">
      {/* Top Nav Sections */}
      <div className="p-3 space-y-4 overflow-y-auto">
        {/* Main Navigation Items */}
        <div className="space-y-1">
          <button
            onClick={() => {
              onSelectGroup(undefined);
              onSelectView('all');
            }}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              currentView === 'all' && !selectedGroupId
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <Server className="w-4 h-4 text-indigo-400" />
              <span>All Servers</span>
            </div>
            <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-white/[0.06] text-slate-400 font-mono">
              {serverCount}
            </span>
          </button>

          <button
            onClick={() => {
              onSelectGroup(undefined);
              onSelectView('favorites');
            }}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              currentView === 'favorites'
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <Star className="w-4 h-4 text-amber-400" />
              <span>Favorites</span>
            </div>
            <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-white/[0.06] text-slate-400 font-mono">
              {favoriteCount}
            </span>
          </button>

          <button
            onClick={() => {
              onSelectGroup(undefined);
              onSelectView('history');
            }}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              currentView === 'history'
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <Clock className="w-4 h-4 text-cyan-400" />
              <span>Recent History</span>
            </div>
          </button>
        </div>

        {/* Groups Accordion */}
        <div className="space-y-1">
          <div className="flex items-center justify-between px-2 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            <button
              onClick={() => setGroupsExpanded(!groupsExpanded)}
              className="flex items-center space-x-1 hover:text-slate-200 transition-colors"
            >
              {groupsExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              <span>Server Groups</span>
            </button>
            <button
              onClick={onAddGroup}
              className="p-1 rounded hover:bg-white/[0.08] hover:text-white transition-colors"
              title="Add Group"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>

          {groupsExpanded && (
            <div className="space-y-0.5 pl-2 mt-1">
              {groups.length === 0 ? (
                <div className="mx-1 px-3 py-2.5 rounded-lg border border-dashed border-white/[0.08] bg-white/[0.01] text-center">
                  <p className="text-[11px] text-slate-500">No groups yet</p>
                  <button
                    onClick={onAddGroup}
                    className="mt-1 text-[11px] font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
                  >
                    + Create a group
                  </button>
                </div>
              ) : (
                groups.map((group) => {
                  const isSelected = selectedGroupId === group.id;
                  return (
                    <button
                      key={group.id}
                      onClick={() => {
                        onSelectView('all');
                        onSelectGroup(group.id);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs transition-all ${
                        isSelected
                          ? 'bg-indigo-600/20 text-indigo-300 font-medium'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.03]'
                      }`}
                    >
                      <div className="flex items-center space-x-2 truncate">
                        <Folder
                          className="w-3.5 h-3.5"
                          style={{ color: group.color || '#818cf8' }}
                        />
                        <span className="truncate">{group.name}</span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* SSH Keys & Security */}
        <div className="space-y-1 pt-2 border-t border-white/[0.06]">
          <div className="px-2 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            Security & Tools
          </div>

          <button
            onClick={() => onSelectView('keys')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              currentView === 'keys'
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <KeyRound className="w-4 h-4 text-emerald-400" />
              <span>SSH Keys</span>
            </div>
            <span className="text-[11px] px-1.5 py-0.2 rounded-full bg-white/[0.06] text-slate-400 font-mono">
              {keyCount}
            </span>
          </button>

          <button
            onClick={() => onSelectView('settings')}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              currentView === 'settings'
                ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30'
                : 'text-slate-300 hover:text-white hover:bg-white/[0.04]'
            }`}
          >
            <div className="flex items-center space-x-2.5">
              <Settings className="w-4 h-4 text-slate-400" />
              <span>Settings</span>
            </div>
          </button>
        </div>
      </div>

      {/* Footer Info with HotShells Branding */}
      <div className="p-3 border-t border-white/[0.06] space-y-2">
        <a
          href="https://www.HotShells.net"
          onClick={(e) => {
            e.preventDefault();
            tauriApi.openExternal('https://www.HotShells.net');
          }}
          className="flex flex-col items-center justify-center p-2 rounded-lg bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.04] hover:border-indigo-500/30 transition-all group cursor-pointer text-center"
          title="Visit HotShells.net"
        >
          <img
            src="/hotshells-flame.png"
            alt="HotShells Logo"
            className="h-14 w-14 object-contain opacity-85 group-hover:opacity-100 transition-opacity mb-1"
          />
          <span className="text-[11px] font-medium text-slate-400 group-hover:text-indigo-300 transition-colors">
            Design By <span className="font-semibold text-slate-200 group-hover:text-white">HotShells WSP</span>
          </span>
        </a>

        <div className="flex items-center justify-between text-[10px] text-slate-500 px-1">
          <span className="font-mono">NexusSSH v1.0.0</span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-mono text-[9px]">
            KEYRING ACTIVE
          </span>
        </div>
      </div>
    </div>
  );
};
