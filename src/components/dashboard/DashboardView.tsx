import React, { useState } from 'react';
import {
  Plus,
  Search,
  Server as ServerIcon,
  Folder,
  Zap,
  Star,
  KeyRound,
  Clock,
  History,
  Trash2,
  X,
} from 'lucide-react';
import { Server, ServerGroup, SSHKey, ConnectionHistoryItem } from '../../types';
import { ServerCard } from './ServerCard';

interface DashboardViewProps {
  servers: Server[];
  groups: ServerGroup[];
  keys: SSHKey[];
  history: ConnectionHistoryItem[];
  selectedGroupId?: string;
  filterMode: string;
  onConnect: (server: Server) => void;
  onOpenSftp: (server: Server) => void;
  onAddServer: () => void;
  onEditServer: (server: Server) => void;
  onDeleteServer: (serverId: string) => void;
  onToggleFavorite: (server: Server) => void;
  onQuickConnect: () => void;
  onSelectGroup?: (groupId?: string) => void;
  onClearHistory?: () => void;
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '';
  const diff = Date.now() - then;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

/** Reconnect from a history entry: prefer the saved profile, else connect ad-hoc. */
function serverFromHistory(h: ConnectionHistoryItem): Server {
  return {
    id: 'hist_' + Date.now(),
    name: h.serverName,
    hostname: h.hostname,
    port: h.port,
    username: h.username,
    authType: 'password',
    tags: [],
    favorite: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  servers,
  groups,
  keys,
  history,
  selectedGroupId,
  filterMode,
  onConnect,
  onOpenSftp,
  onAddServer,
  onEditServer,
  onDeleteServer,
  onToggleFavorite,
  onQuickConnect,
  onSelectGroup,
  onClearHistory,
}) => {
  const [searchTerm, setSearchTerm] = useState('');

  const currentGroup = selectedGroupId
    ? groups.find((g) => g.id === selectedGroupId)
    : undefined;

  const favoriteCount = servers.filter((s) => s.favorite).length;
  const showOverview = !selectedGroupId && filterMode === 'all' && !searchTerm;

  const filteredServers = servers.filter((s) => {
    if (filterMode === 'favorites' && !s.favorite) return false;
    if (selectedGroupId && s.groupId !== selectedGroupId) return false;
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    return (
      s.name.toLowerCase().includes(term) ||
      s.hostname.toLowerCase().includes(term) ||
      s.username.toLowerCase().includes(term) ||
      s.tags.some((t) => t.toLowerCase().includes(term))
    );
  });

  const reconnectFromHistory = (h: ConnectionHistoryItem) => {
    const s = servers.find((item) => item.id === h.serverId);
    onConnect(s ?? serverFromHistory(h));
  };

  const stats = [
    { label: 'Servers', value: servers.length, icon: ServerIcon, tint: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' },
    { label: 'Favorites', value: favoriteCount, icon: Star, tint: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
    { label: 'Groups', value: groups.length, icon: Folder, tint: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20' },
    { label: 'SSH Keys', value: keys.length, icon: KeyRound, tint: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  ];

  // --- History view (sidebar "Recent History") ---------------------------
  if (filterMode === 'history') {
    return (
      <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#0f1117]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
          <div>
            <h1 className="text-xl font-bold text-slate-100 flex items-center space-x-2.5">
              <History className="w-5 h-5 text-cyan-400" />
              <span>Connection History</span>
              <span className="text-xs font-mono font-normal px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
                {history.length} {history.length === 1 ? 'session' : 'sessions'}
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Every SSH session you started, newest first — click one to reconnect
            </p>
          </div>
          {history.length > 0 && onClearHistory && (
            <button
              onClick={() => {
                if (confirm('Clear all connection history?')) onClearHistory();
              }}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-medium transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear History</span>
            </button>
          )}
        </div>

        {history.length === 0 ? (
          <div className="p-12 text-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.01] space-y-4">
            <div className="w-12 h-12 rounded-xl bg-cyan-600/15 border border-cyan-500/30 text-cyan-400 flex items-center justify-center mx-auto">
              <History className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-200">No connection history yet</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Connect to a server and it will show up here, so you can jump back in with one click.
              </p>
            </div>
            <div className="flex items-center justify-center pt-2">
              <button
                onClick={onQuickConnect}
                className="flex items-center space-x-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-lg shadow-indigo-600/25 transition-all"
              >
                <Zap className="w-4 h-4" />
                <span>Quick Connect</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.06] bg-white/[0.01] overflow-hidden divide-y divide-white/[0.04]">
            {history.map((h) => (
              <button
                key={h.id}
                onClick={() => reconnectFromHistory(h)}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left hover:bg-white/[0.04] transition-colors group"
              >
                <div className="flex items-center space-x-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-400 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors shrink-0">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-200 truncate group-hover:text-indigo-300">
                      {h.serverName}
                    </p>
                    <p className="text-[11px] text-slate-400 font-mono truncate">
                      {h.username}@{h.hostname}:{h.port}
                    </p>
                  </div>
                </div>
                <span
                  className="text-[11px] text-slate-500 font-mono shrink-0"
                  title={new Date(h.connectedAt).toLocaleString()}
                >
                  {timeAgo(h.connectedAt)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  // --- Servers view --------------------------------------------------------
  const emptyTitle = searchTerm
    ? 'No servers match your search'
    : filterMode === 'favorites'
    ? 'No favorites yet'
    : selectedGroupId
    ? `No servers in “${currentGroup?.name ?? 'this group'}” yet`
    : 'No servers configured yet';
  const emptyCopy = searchTerm
    ? 'Try a different name, hostname, username, or tag.'
    : filterMode === 'favorites'
    ? 'Star a server to pin it here for one-click access.'
    : selectedGroupId
    ? 'Add a server to this group, or move an existing one into it from Edit Profile.'
    : 'Add your VPS, cloud instances, or home lab servers to start lightning-fast SSH & SFTP sessions.';

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#0f1117]">
      {/* Top Banner / Hero Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/[0.06]">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center space-x-2.5">
            <span>
              {selectedGroupId
                ? currentGroup?.name || 'Group Servers'
                : filterMode === 'favorites'
                ? 'Favorite Servers'
                : 'All Servers'}
            </span>
            <span className="text-xs font-mono font-normal px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
              {filteredServers.length} {filteredServers.length === 1 ? 'host' : 'hosts'}
            </span>
            {selectedGroupId && onSelectGroup && (
              <button
                onClick={() => onSelectGroup(undefined)}
                className="flex items-center space-x-1 text-[11px] font-medium text-slate-400 hover:text-white px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] transition-colors"
                title="Show all servers"
              >
                <X className="w-3 h-3" />
                <span>Show all</span>
              </button>
            )}
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            High-performance private desktop SSH & SFTP management
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search servers, tags, hosts..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-9 pr-4 py-1.5 w-60 rounded-lg bg-white/[0.04] border border-white/[0.08] focus:border-indigo-500 focus:outline-none text-xs text-slate-200 placeholder-slate-500 transition-colors"
            />
          </div>

          <button
            onClick={onQuickConnect}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-slate-200 font-medium text-xs transition-all active:scale-[0.98]"
          >
            <Zap className="w-4 h-4 text-indigo-400" />
            <span>Quick Connect</span>
          </button>

          <button
            onClick={onAddServer}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-md shadow-indigo-600/30 transition-all active:scale-[0.98]"
          >
            <Plus className="w-4 h-4" />
            <span>New Server</span>
          </button>
        </div>
      </div>

      {/* Stats strip */}
      {showOverview && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="flex items-center space-x-3 px-4 py-3 rounded-xl bg-white/[0.02] border border-white/[0.06]"
            >
              <div
                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 ${stat.tint}`}
              >
                <stat.icon className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <p className="text-lg font-bold leading-none text-slate-100">{stat.value}</p>
                <p className="text-[11px] text-slate-400 mt-1">{stat.label}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Groups strip */}
      {showOverview && groups.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span>Server Groups</span>
            <span className="font-normal text-slate-500">
              {groups.length} {groups.length === 1 ? 'group' : 'groups'}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => {
              const count = servers.filter((s) => s.groupId === g.id).length;
              return (
                <button
                  key={g.id}
                  onClick={() => onSelectGroup?.(g.id)}
                  className="flex items-center space-x-2 px-3 py-2 rounded-lg bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.06] hover:border-indigo-500/40 transition-all group"
                  title={`Show servers in ${g.name}`}
                >
                  <Folder className="w-4 h-4 shrink-0" style={{ color: g.color || '#818cf8' }} />
                  <span className="text-xs font-medium text-slate-200 group-hover:text-white">
                    {g.name}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-full bg-white/[0.06] text-slate-400">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Connections */}
      {showOverview && history.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-400">
            <span className="flex items-center space-x-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Recent Connections</span>
            </span>
            <span className="font-normal text-slate-500">
              {history.length} total · click to reconnect
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {history.slice(0, 4).map((h) => (
              <div
                key={h.id}
                onClick={() => reconnectFromHistory(h)}
                className="p-3 rounded-lg bg-white/[0.02] hover:bg-white/[0.05] border border-white/[0.06] hover:border-indigo-500/30 cursor-pointer transition-all flex items-center space-x-3 group"
              >
                <div className="w-8 h-8 rounded-md bg-indigo-500/10 text-indigo-400 flex items-center justify-center group-hover:bg-indigo-600 group-hover:text-white transition-colors shrink-0">
                  <Zap className="w-4 h-4" />
                </div>
                <div className="truncate min-w-0">
                  <p className="text-xs font-medium text-slate-200 truncate group-hover:text-indigo-300">
                    {h.serverName}
                  </p>
                  <p className="text-[11px] text-slate-400 font-mono truncate">
                    {h.username}@{h.hostname}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-0.5">{timeAgo(h.connectedAt)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* No-history-yet hint (intentional, not a void) */}
      {showOverview && history.length === 0 && servers.length > 0 && (
        <div className="flex items-center space-x-3 px-4 py-3 rounded-xl border border-dashed border-white/[0.08] bg-white/[0.01]">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" />
          </div>
          <p className="text-xs text-slate-400">
            <span className="font-medium text-slate-300">No recent connections yet.</span> Connect
            to a server and it will show up here for one-click reconnect.
          </p>
        </div>
      )}

      {/* Servers Grid */}
      {filteredServers.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-dashed border-white/[0.1] bg-white/[0.01] space-y-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-600/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center mx-auto">
            <ServerIcon className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-200">{emptyTitle}</h3>
            <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">{emptyCopy}</p>
          </div>
          <div className="flex items-center justify-center space-x-3 pt-2">
            <button
              onClick={onAddServer}
              className="flex items-center space-x-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-lg shadow-indigo-600/25 transition-all"
            >
              <Plus className="w-4 h-4" />
              <span>{servers.length === 0 ? 'Add Your First Server' : 'Add Server'}</span>
            </button>
            <button
              onClick={onQuickConnect}
              className="flex items-center space-x-2 px-4 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-slate-300 text-xs font-medium transition-all"
            >
              <Zap className="w-4 h-4 text-indigo-400" />
              <span>Quick Connect</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
          {filteredServers.map((server) => (
            <ServerCard
              key={server.id}
              server={server}
              keys={keys}
              onConnect={onConnect}
              onOpenSftp={onOpenSftp}
              onEdit={onEditServer}
              onDelete={onDeleteServer}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
};
