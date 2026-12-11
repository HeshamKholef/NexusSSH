import React, { useState } from 'react';
import { Lock, Shield, KeyRound, ArrowRight, AlertCircle, Terminal } from 'lucide-react';
import { tauriApi } from '@/lib/tauri-api';

interface LockScreenProps {
  is2FaEnabled: boolean;
  onUnlocked: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({ is2FaEnabled, onUnlocked }) => {
  const [password, setPassword] = useState('');
  const [code2Fa, setCode2Fa] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('Please enter your master password');
      return;
    }
    if (is2FaEnabled && (!code2Fa || code2Fa.length !== 6)) {
      setError('Please enter the 6-digit 2FA code from your Authenticator app');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await tauriApi.verifyAuth({ password, code2Fa });
      if (res.success) {
        onUnlocked();
      } else {
        setError(res.error || 'Authentication failed');
      }
    } catch (err: any) {
      setError(err.message || 'Error unlocking application');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#07090e] p-4 select-none">
      {/* Background glow effects */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 w-80 h-80 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="w-full max-w-sm relative z-10 space-y-6 text-center">
        {/* Logo and Header */}
        <div className="space-y-3 flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-indigo-600 via-indigo-500 to-cyan-400 flex items-center justify-center shadow-2xl shadow-indigo-500/30">
            <Lock className="w-7 h-7 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-wide text-white">
              Nexus<span className="text-indigo-400 font-extrabold">SSH</span> Locked
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Enter your credentials to access saved server profiles
            </p>
          </div>
        </div>

        {/* Lock Form */}
        <form
          onSubmit={handleUnlock}
          className="p-6 rounded-2xl bg-[#131622]/90 border border-white/[0.08] backdrop-blur-xl shadow-2xl space-y-4 text-left"
        >
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-slate-300 font-medium text-xs mb-1">
              Master Password
            </label>
            <input
              type="password"
              required
              placeholder="Enter master password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              className="w-full px-3 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {is2FaEnabled && (
            <div>
              <label className="block text-slate-300 font-medium text-xs mb-1">
                2FA Authenticator Code (6-digits)
              </label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="000000"
                value={code2Fa}
                onChange={(e) => setCode2Fa(e.target.value.replace(/\D/g, ''))}
                className="w-full px-3 py-2.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-center font-mono text-lg tracking-widest text-cyan-400 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-medium text-xs shadow-lg shadow-indigo-600/30 flex items-center justify-center space-x-2 transition-all active:scale-[0.98]"
          >
            <span>{loading ? 'Verifying...' : 'Unlock NexusSSH'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        {/* Footer info */}
        <div className="flex flex-col items-center space-y-1 text-[11px] text-slate-500">
          <span className="flex items-center space-x-1">
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
            <span>Protected by the OS keyring</span>
          </span>
          <span className="text-[10px] text-slate-600">Design By HotShells WSP</span>
        </div>
      </div>
    </div>
  );
};
