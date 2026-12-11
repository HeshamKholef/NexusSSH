import React, { useState } from 'react';
import {
  Server as ServerIcon,
  Play,
  FolderGit2,
  Star,
  MoreVertical,
  KeyRound,
  Lock,
  Fingerprint,
  Edit2,
  Trash2,
  User,
  ExternalLink,
} from 'lucide-react';
import { Server, SSHKey } from '../../types';

interface ServerCardProps {
  server: Server;
  onConnect: (server: Server) => void;
  onOpenSftp: (server: Server) => void;
  onEdit: (server: Server) => void;
  onDelete: (serverId: string) => void;
  onToggleFavorite: (server: Server) => void;
  keys: SSHKey[];
}

export const ServerCard: React.FC<ServerCardProps> = ({
  server,
  onConnect,
  onOpenSftp,
  onEdit,
  onDelete,
  onToggleFavorite,
  keys,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  const matchedKey = server.keyId ? keys.find((k) => k.id === server.keyId) : undefined;

  return (
    <div className="w-full glass-card rounded-2xl p-4 flex flex-col justify-between relative group border border-white/[0.08] hover:border-indigo-500/40 hover:shadow-xl hover:shadow-indigo-500/10 transition-all overflow-hidden">
      {/* Top Header Row */}
      <div className="w-full">
        <div className="flex items-start justify-between gap-2.5 w-full">
          {/* Server Identity */}
          <div className="flex items-center space-x-3 min-w-0 flex-1">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-md border border-white/[0.08]"
              style={{
                backgroundColor: server.color ? `${server.color}25` : 'rgba(99, 102, 241, 0.2)',
                color: server.color || '#818cf8',
              }}
            >
              <ServerIcon className="w-5 h-5" />
            </div>

            <div className="min-w-0 flex-1">
              <h3 className="font-semibold text-slate-100 text-sm group-hover:text-indigo-300 transition-colors truncate">
                {server.name}
              </h3>
              <p className="text-xs text-slate-400 font-mono truncate flex items-center space-x-1 mt-0.5">
                <span className="truncate">{server.hostname}</span>
                <span className="text-slate-600 shrink-0">:</span>
                <span className="text-slate-500 shrink-0">{server.port}</span>
              </p>
            </div>
          </div>

          {/* Integrated Action Cluster - Always firmly inside card */}
          <div className="flex items-center space-x-1 shrink-0">
            <button
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(server);
              }}
              className={`p-1.5 rounded-lg border transition-all ${
                server.favorite
                  ? 'bg-amber-500/15 border-amber-500/35 text-amber-400 shadow-sm shadow-amber-500/20'
                  : 'bg-white/[0.03] border-white/[0.06] text-slate-500 hover:text-amber-300 hover:bg-white/[0.08]'
              }`}
              title={server.favorite ? 'Remove Favorite' : 'Mark as Favorite'}
            >
              <Star className="w-3.5 h-3.5" fill={server.favorite ? 'currentColor' : 'none'} />
            </button>

            <div className="relative">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setMenuOpen(!menuOpen);
                }}
                className="p-1.5 rounded-lg bg-white/[0.03] border border-white/[0.06] text-slate-400 hover:text-white hover:bg-white/[0.08] transition-colors"
                title="Server Options"
              >
                <MoreVertical className="w-3.5 h-3.5" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuOpen(false);
                    }}
                  />
                  <div
                    className="absolute right-0 top-8 z-50 w-38 py-1.5 bg-[#161a26] border border-white/[0.12] rounded-xl shadow-2xl text-xs backdrop-blur-xl font-medium"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onEdit(server);
                      }}
                      className="w-full flex items-center space-x-2.5 px-3 py-2 text-slate-300 hover:text-white hover:bg-white/[0.08] text-left transition-colors"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Edit Profile</span>
                    </button>
                    <div className="h-[1px] bg-white/[0.06] my-1" />
                    <button
                      onClick={() => {
                        setMenuOpen(false);
                        onDelete(server.id);
                      }}
                      className="w-full flex items-center space-x-2.5 px-3 py-2 text-rose-400 hover:text-rose-300 hover:bg-rose-500/15 text-left transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Server Metadata Badges */}
        <div className="mt-3.5 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="flex items-center space-x-1 px-2 py-0.5 rounded-md bg-white/[0.04] text-slate-300 font-mono border border-white/[0.06]">
            <User className="w-2.5 h-2.5 text-slate-400" />
            <span className="truncate max-w-[90px]">{server.username}</span>
          </span>

          <span className="flex items-center space-x-1 px-2 py-0.5 rounded-md bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
            {server.authType === 'key' ? (
              <>
                <KeyRound className="w-3 h-3 text-emerald-400 shrink-0" />
                <span className="truncate max-w-[100px]">{matchedKey ? matchedKey.name : 'SSH Key'}</span>
              </>
            ) : server.authType === 'agent' ? (
              <>
                <Fingerprint className="w-3 h-3 text-cyan-400 shrink-0" />
                <span>SSH Agent</span>
              </>
            ) : (
              <>
                <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                <span>Password</span>
              </>
            )}
          </span>

          {server.tags &&
            server.tags.map((tag) => (
              <span
                key={tag}
                className="px-1.5 py-0.5 rounded bg-white/[0.03] border border-white/[0.04] text-slate-400 text-[10px]"
              >
                #{tag}
              </span>
            ))}
        </div>

        {/* Notes snippet */}
        {server.notes && (
          <p className="mt-2 text-[11px] text-slate-400/80 line-clamp-1 italic">
            "{server.notes}"
          </p>
        )}
      </div>

      {/* Action Buttons Row */}
      <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center space-x-2">
        <button
          onClick={() => onConnect(server)}
          className="flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-medium text-xs shadow-md shadow-indigo-600/25 transition-all active:scale-[0.98]"
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          <span>CONNECT</span>
        </button>

        <button
          onClick={() => onOpenSftp(server)}
          className="p-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-slate-300 hover:text-white transition-all active:scale-[0.98]"
          title="Open SFTP File Browser"
        >
          <FolderGit2 className="w-4 h-4 text-cyan-400" />
        </button>
      </div>
    </div>
  );
};
