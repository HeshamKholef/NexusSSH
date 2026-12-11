import React from 'react';
import { AlertTriangle, ShieldAlert, ShieldCheck, X } from 'lucide-react';

interface HostKeyModalProps {
  data: {
    verificationId: string;
    sessionId: string;
    hostname: string;
    port: number;
    algorithm: string;
    fingerprint: string;
    isMismatch: boolean;
    oldFingerprint?: string;
  } | null;
  onRespond: (verificationId: string, trust: boolean) => void;
}

export const HostKeyModal: React.FC<HostKeyModalProps> = ({ data, onRespond }) => {
  if (!data) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="w-full max-w-lg bg-[#141824] border border-white/[0.1] rounded-2xl shadow-2xl p-6 space-y-4">
        {data.isMismatch ? (
          /* SECURITY WARNING (MISMATCH / MITM RISK) */
          <>
            <div className="flex items-center space-x-3 text-rose-400">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 border border-rose-500/30 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-rose-300">SECURITY WARNING: Host Key Changed!</h2>
                <p className="text-xs text-rose-400/80">Potential Man-In-The-Middle (MITM) Attack</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              The host key fingerprint for <span className="font-mono text-white font-semibold">{data.hostname}:{data.port}</span> has changed since your last connection.
            </p>

            <div className="space-y-2 p-3 rounded-lg bg-black/50 border border-rose-500/20 text-xs font-mono">
              <div>
                <span className="text-slate-500 block text-[10px]">PREVIOUS TRUSTED FINGERPRINT:</span>
                <span className="text-slate-300 break-all">{data.oldFingerprint}</span>
              </div>
              <div className="pt-2 border-t border-white/[0.06]">
                <span className="text-rose-400 block text-[10px]">NEW PRESENTED FINGERPRINT ({data.algorithm}):</span>
                <span className="text-rose-300 font-bold break-all">{data.fingerprint}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400 italic">
              This can happen if the server was recently re-installed or its SSH keys regenerated. If you are unsure, cancel immediately!
            </p>

            <div className="flex items-center justify-end space-x-3 pt-3 border-t border-white/[0.06]">
              <button
                onClick={() => onRespond(data.verificationId, false)}
                className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium text-xs shadow-lg shadow-rose-600/30"
              >
                Cancel Connection (Recommended)
              </button>
              <button
                onClick={() => onRespond(data.verificationId, true)}
                className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-400 hover:text-white text-xs"
              >
                Accept New Key & Connect
              </button>
            </div>
          </>
        ) : (
          /* TRUST ON FIRST USE */
          <>
            <div className="flex items-center space-x-3 text-amber-400">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h2 className="text-base font-bold text-amber-300">Unknown SSH Host Key</h2>
                <p className="text-xs text-amber-400/80">First time connecting to this server</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              You are establishing an SSH connection to:
              <br />
              <span className="font-mono text-white font-semibold text-sm">
                {data.hostname}:{data.port}
              </span>
            </p>

            <div className="p-3 rounded-lg bg-black/50 border border-white/[0.06] space-y-1.5 text-xs font-mono">
              <div className="text-slate-400 text-[11px]">
                Key Algorithm: <span className="text-slate-200">{data.algorithm}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">SHA256 FINGERPRINT:</span>
                <span className="text-emerald-400 font-semibold break-all select-all">
                  {data.fingerprint}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-400">
              Do you trust this host key? Once accepted, it will be safely remembered.
            </p>

            <div className="flex items-center justify-end space-x-2 pt-3 border-t border-white/[0.06]">
              <button
                onClick={() => onRespond(data.verificationId, false)}
                className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 font-medium text-xs"
              >
                Cancel
              </button>
              <button
                onClick={() => onRespond(data.verificationId, true)}
                className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-md shadow-indigo-600/30"
              >
                Trust & Connect
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
