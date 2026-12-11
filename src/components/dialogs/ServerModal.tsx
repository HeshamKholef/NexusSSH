import React, { useState, useEffect } from 'react';
import {
  Server as ServerIcon,
  KeyRound,
  Lock,
  Fingerprint,
  Tag,
  FileText,
  Star,
  Folder,
  X,
  Palette,
} from 'lucide-react';
import { Server, ServerGroup, SSHKey } from '../../types';

interface ServerModalProps {
  isOpen: boolean;
  serverToEdit?: Server | null;
  groups: ServerGroup[];
  keys: SSHKey[];
  onClose: () => void;
  onSave: (server: Server, passwordCredential?: string) => void;
  onOpenKeyModal: () => void;
}

const COLOR_PALETTE = [
  '#6366f1', // Indigo
  '#3b82f6', // Blue
  '#06b6d4', // Cyan
  '#10b981', // Emerald
  '#f59e0b', // Amber
  '#f43f5e', // Rose
  '#8b5cf6', // Violet
  '#ec4899', // Pink
];

export const ServerModal: React.FC<ServerModalProps> = ({
  isOpen,
  serverToEdit,
  groups,
  keys,
  onClose,
  onSave,
  onOpenKeyModal,
}) => {
  const [name, setName] = useState('');
  const [hostname, setHostname] = useState('');
  const [port, setPort] = useState(22);
  const [username, setUsername] = useState('root');
  const [authType, setAuthType] = useState<'key' | 'password' | 'agent'>('key');
  const [keyId, setKeyId] = useState('');
  const [password, setPassword] = useState('');
  const [groupId, setGroupId] = useState('');
  const [color, setColor] = useState('#6366f1');
  const [tagsStr, setTagsStr] = useState('');
  const [notes, setNotes] = useState('');
  const [favorite, setFavorite] = useState(false);

  useEffect(() => {
    if (serverToEdit) {
      setName(serverToEdit.name);
      setHostname(serverToEdit.hostname);
      setPort(serverToEdit.port || 22);
      setUsername(serverToEdit.username);
      setAuthType(
        serverToEdit.authType === 'password'
          ? 'password'
          : serverToEdit.authType === 'agent'
          ? 'agent'
          : 'key',
      );
      setKeyId(serverToEdit.keyId || (keys[0]?.id ?? ''));
      setPassword('');
      setGroupId(serverToEdit.groupId || '');
      setColor(serverToEdit.color || '#6366f1');
      setTagsStr(serverToEdit.tags?.join(', ') || '');
      setNotes(serverToEdit.notes || '');
      setFavorite(serverToEdit.favorite || false);
    } else {
      setName('');
      setHostname('');
      setPort(22);
      setUsername('root');
      setAuthType(keys.length > 0 ? 'key' : 'password');
      setKeyId(keys[0]?.id || '');
      setPassword('');
      setGroupId(groups[0]?.id || '');
      setColor('#6366f1');
      setTagsStr('');
      setNotes('');
      setFavorite(false);
    }
  }, [serverToEdit, isOpen, keys, groups]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !hostname || !username) return;

    const tags = tagsStr
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const serverData: Server = {
      id: serverToEdit?.id || `srv_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      hostname,
      port: Number(port) || 22,
      username,
      authType,
      keyId: authType === 'key' ? keyId : undefined,
      groupId: groupId || undefined,
      tags,
      color,
      notes: notes || undefined,
      favorite,
      createdAt: serverToEdit?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSave(serverData, authType === 'password' && password ? password : undefined);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="w-full max-w-lg bg-[#141824] border border-white/[0.1] rounded-2xl shadow-2xl p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-white"
              style={{ backgroundColor: color }}
            >
              <ServerIcon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                {serverToEdit ? 'Edit Server Profile' : 'New Server Profile'}
              </h2>
              <p className="text-[11px] text-slate-400">
                Configure connection parameters and credentials
              </p>
            </div>
          </div>

          <button onClick={onClose} className="p-1 rounded text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Server Name & Favorite */}
          <div className="flex items-center space-x-3">
            <div className="flex-1">
              <label className="block text-slate-300 font-medium mb-1">Server Name</label>
              <input
                type="text"
                required
                placeholder="e.g. HotShells Radio"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Favorite</label>
              <button
                type="button"
                onClick={() => setFavorite(!favorite)}
                className={`p-2 rounded-lg border transition-colors ${
                  favorite
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-400'
                    : 'bg-white/[0.04] border-white/[0.08] text-slate-500 hover:text-slate-300'
                }`}
              >
                <Star className="w-4 h-4" fill={favorite ? 'currentColor' : 'none'} />
              </button>
            </div>
          </div>

          {/* Hostname & Port */}
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-slate-300 font-medium mb-1">Hostname or IP</label>
              <input
                type="text"
                required
                placeholder="e.g. vps.domain.com"
                value={hostname}
                onChange={(e) => setHostname(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Port</label>
              <input
                type="number"
                required
                value={port}
                onChange={(e) => setPort(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Username & Authentication Selection */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Username</label>
              <input
                type="text"
                required
                placeholder="e.g. hkadmin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 font-mono focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Authentication</label>
              <div className="grid grid-cols-3 p-0.5 rounded-lg bg-black/40 border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setAuthType('key')}
                  className={`py-1.5 rounded-md flex items-center justify-center space-x-1 transition-all ${
                    authType === 'key'
                      ? 'bg-indigo-600 text-white font-medium shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <KeyRound className="w-3 h-3" />
                  <span>Key</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuthType('password')}
                  className={`py-1.5 rounded-md flex items-center justify-center space-x-1 transition-all ${
                    authType === 'password'
                      ? 'bg-indigo-600 text-white font-medium shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Lock className="w-3 h-3" />
                  <span>Password</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAuthType('agent')}
                  className={`py-1.5 rounded-md flex items-center justify-center space-x-1 transition-all ${
                    authType === 'agent'
                      ? 'bg-indigo-600 text-white font-medium shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Fingerprint className="w-3 h-3" />
                  <span>Agent</span>
                </button>
              </div>
            </div>
          </div>

          {/* Dynamic Auth fields */}
          {authType === 'key' ? (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-slate-300 font-medium">Assigned SSH Key</label>
                <button
                  type="button"
                  onClick={onOpenKeyModal}
                  className="text-indigo-400 hover:text-indigo-300 text-[11px]"
                >
                  + Generate New Key
                </button>
              </div>
              <select
                value={keyId}
                onChange={(e) => setKeyId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#1a1f2c] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {keys.length === 0 ? (
                  <option value="">No keys available (Please create or import one)</option>
                ) : (
                  keys.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.name} ({k.type.toUpperCase()})
                    </option>
                  ))
                )}
              </select>
            </div>
          ) : authType === 'agent' ? (
            <div className="p-3 rounded-lg bg-white/[0.03] border border-white/[0.06] text-[11px] text-slate-400 leading-relaxed">
              Uses keys from your local SSH agent (ssh-agent, 1Password, …). No
              password is stored for this server.
            </div>
          ) : (
            <div>
              <label className="block text-slate-300 font-medium mb-1">
                Password {serverToEdit ? '(Leave blank to keep existing)' : ''}
              </label>
              <input
                type="password"
                placeholder={serverToEdit ? '••••••••' : 'Enter server password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}

          {/* Group & Color */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Server Group</label>
              <select
                value={groupId}
                onChange={(e) => setGroupId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#1a1f2c] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="">No Group</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Color Tag</label>
              <div className="flex items-center space-x-1.5 pt-1">
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${
                      color === c ? 'scale-110 border-white' : 'border-transparent opacity-80'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Tags & Notes */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 font-medium mb-1">Tags (Comma-separated)</label>
              <input
                type="text"
                placeholder="production, vps, radio"
                value={tagsStr}
                onChange={(e) => setTagsStr(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Notes</label>
              <input
                type="text"
                placeholder="Optional notes or admin remarks"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end space-x-2 pt-3 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md shadow-indigo-600/30 transition-all"
            >
              Save Profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
