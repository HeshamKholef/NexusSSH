import React, { useState, useEffect } from 'react';
import { ShieldCheck, Copy, Check, X, AlertCircle, QrCode } from 'lucide-react';
import { tauriApi } from '@/lib/tauri-api';

interface TwoFactorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const TwoFactorModal: React.FC<TwoFactorModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [secret, setSecret] = useState('');
  const [qrCodeData, setQrCodeData] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCode('');
      setError('');
      tauriApi.generate2Fa().then((res) => {
        setSecret(res.secret);
        setQrCodeData(res.qrDataUrl);
      });
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopySecret = () => {
    tauriApi.copyToClipboard(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleVerifyAndEnable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code || code.length !== 6) {
      setError('Please enter the 6-digit code from your Authenticator app');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const res = await tauriApi.enable2Fa(secret, code);
      if (res.success) {
        onSuccess();
        onClose();
      } else {
        setError(res.error || 'Invalid 6-digit code. Please try again.');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to enable 2FA');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none">
      <div className="w-full max-w-md bg-[#141824] border border-white/[0.1] rounded-2xl shadow-2xl p-6 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <ShieldCheck className="w-5 h-5 text-cyan-400" />
            <h2 className="text-base font-bold text-slate-100">Set Up Two-Factor Authentication</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          Scan this QR code with Google Authenticator, Microsoft Authenticator, Authy, or 1Password to protect NexusSSH.
        </p>

        {/* QR Code Container */}
        <div className="flex flex-col items-center justify-center p-4 bg-black/50 border border-white/[0.08] rounded-xl space-y-3">
          {qrCodeData ? (
            <img
              src={qrCodeData}
              alt="2FA QR Code"
              className="w-48 h-48 rounded-lg shadow-lg border border-cyan-500/20"
            />
          ) : (
            <div className="w-48 h-48 flex items-center justify-center text-xs text-slate-500">
              Generating QR Code...
            </div>
          )}

          {/* Manual Entry Key */}
          <div className="w-full space-y-1 text-center">
            <span className="text-[10px] text-slate-400 uppercase tracking-wider block">
              Manual Entry Secret Key:
            </span>
            <div className="flex items-center justify-center space-x-2 p-2 rounded-lg bg-white/[0.04] border border-white/[0.06] text-xs font-mono text-cyan-300">
              <span className="tracking-widest">{secret}</span>
              <button
                type="button"
                onClick={handleCopySecret}
                className="p-1 hover:text-white transition-colors"
                title="Copy secret key"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Verification Form */}
        <form onSubmit={handleVerifyAndEnable} className="space-y-4 text-xs">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-slate-300 font-medium mb-1">
              Enter 6-digit Code from Authenticator to Confirm:
            </label>
            <input
              type="text"
              required
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              autoFocus
              className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-center font-mono text-base tracking-widest text-cyan-400 focus:border-cyan-500 focus:outline-none"
            />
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
              disabled={loading}
              className="px-5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium shadow-md shadow-cyan-600/30"
            >
              {loading ? 'Activating...' : 'Activate 2FA'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
