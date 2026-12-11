import React, { useState } from 'react';
import { Zap, KeyRound, Lock, Fingerprint, X } from 'lucide-react';
import { SSHKey } from '../../types';

interface QuickConnectModalProps {
  isOpen: boolean;
  keys: SSHKey[];
  onClose: () => void;
  onConnect: (opts: any) => void;
}

export const QuickConnectModal: React.FC<QuickConnectModalProps> = ({
  isOpen,
  keys,
  onClose,
  onConnect,
}) => {
  const [hostname, setHostname] = useState('');
  const [port, setPort] = useState(22);
  const [username, setUsername] = useState('root');
  const [authType, setAuthType] = useState<'password' | 'key' | 'agent'>('password');
  const [password, setPassword] = useState('');
  const [keyId, setKeyId] = useState(keys[0]?.id || '');
  const [saveProfile, setSaveProfile] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostname || !username) return;

    onConnect({
      hostname,
      port: Number(port) || 22,
      username,
      authType,
      password: authType === 'password' ? password : undefined,
      keyId: authType === 'key' ? keyId : undefined,
      saveProfile,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="w-full max-w-md bg-[#141824] border border-white/[0.1] rounded-2xl shadow-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/15 text-indigo-400 flex items-center justify-center">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">Quick Connect</h2>
              <p className="text-[11px] text-slate-400">Launch an instant SSH session</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-slate-300 font-medium mb-1">Host / IP</label>
              <input
                type="text"
                required
                placeholder="vps.domain.com"
                value={hostname}
                onChange={(e) => setHostname(e.target.value)}
                autoFocus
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

          <div>
            <label className="block text-slate-300 font-medium mb-1">Username</label>
            <input
              type="text"
              required
              placeholder="hkadmin or root"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 font-mono focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-slate-300 font-medium mb-1">Authentication</label>
            <div className="grid grid-cols-3 p-0.5 rounded-lg bg-black/40 border border-white/[0.08] mb-2">
              <button
                type="button"
                onClick={() => setAuthType('password')}
                className={`py-1.5 rounded-md flex items-center justify-center space-x-1 ${
                  authType === 'password'
                    ? 'bg-indigo-600 text-white font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Lock className="w-3 h-3" />
                <span>Password</span>
              </button>
              <button
                type="button"
                onClick={() => setAuthType('key')}
                className={`py-1.5 rounded-md flex items-center justify-center space-x-1 ${
                  authType === 'key'
                    ? 'bg-indigo-600 text-white font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <KeyRound className="w-3 h-3" />
                <span>SSH Key</span>
              </button>
              <button
                type="button"
                onClick={() => setAuthType('agent')}
                className={`py-1.5 rounded-md flex items-center justify-center space-x-1 ${
                  authType === 'agent'
                    ? 'bg-indigo-600 text-white font-medium'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Fingerprint className="w-3 h-3" />
                <span>Agent</span>
              </button>
            </div>

            {authType === 'password' ? (
              <input
                type="password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            ) : authType === 'agent' ? (
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Uses keys from your local SSH agent — no password needed.
              </p>
            ) : (
              <select
                value={keyId}
                onChange={(e) => setKeyId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#1a1f2c] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                {keys.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.name} ({k.type.toUpperCase()})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center space-x-2 pt-1">
            <input
              type="checkbox"
              id="saveProfileCheck"
              checked={saveProfile}
              onChange={(e) => setSaveProfile(e.target.checked)}
              className="rounded bg-white/[0.04] border-white/[0.2] text-indigo-600 focus:ring-0"
            />
            <label htmlFor="saveProfileCheck" className="text-slate-300 cursor-pointer">
              Save as server profile in library
            </label>
          </div>

          <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/[0.06]">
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
              CONNECT
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
