import React, { useState } from 'react';
import {
  ShieldCheck,
  Download,
  Upload,
  KeyRound,
  Lock,
  CheckCircle2,
  AlertCircle,
  X,
  FileCode,
} from 'lucide-react';
import { tauriApi } from '@/lib/tauri-api';

interface BackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const [mode, setMode] = useState<'export' | 'import'>('export');

  // Export fields
  const [exportPassword, setExportPassword] = useState('');
  const [exportConfirm, setExportConfirm] = useState('');
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [exportLoading, setExportLoading] = useState(false);

  // Import fields
  const [importPassword, setImportPassword] = useState('');
  const [importStatus, setImportStatus] = useState<any | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importLoading, setImportLoading] = useState(false);

  if (!isOpen) return null;

  const handleExport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exportPassword || exportPassword.length < 6) {
      alert('Password must be at least 6 characters long.');
      return;
    }
    if (exportPassword !== exportConfirm) {
      alert('Passwords do not match.');
      return;
    }

    setExportLoading(true);
    setExportStatus(null);
    try {
      const res = await tauriApi.exportEncrypted(exportPassword);
      if (!res.canceled && res.success) {
        setExportStatus(`Backup successfully encrypted and saved to: ${res.filePath}`);
        setExportPassword('');
        setExportConfirm('');
      }
    } catch (err: any) {
      alert(`Export failed: ${err.message}`);
    } finally {
      setExportLoading(false);
    }
  };

  const handleImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!importPassword) {
      alert('Please enter your backup encryption password.');
      return;
    }

    setImportLoading(true);
    setImportStatus(null);
    setImportError(null);
    try {
      const res = await tauriApi.importEncrypted(importPassword);
      if (!res.canceled && res.success) {
        setImportStatus(res);
        setImportPassword('');
        onSuccess();
      }
    } catch (err: any) {
      setImportError(err.message || 'Decryption failed. Please check password.');
    } finally {
      setImportLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div className="w-full max-w-lg bg-[#141824] border border-white/[0.1] rounded-2xl shadow-2xl p-6 space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Secure Encrypted Backup & Restore
              </h2>
              <p className="text-[11px] text-slate-400">
                Military-grade AES-256-GCM + PBKDF2 (100,000 iterations)
              </p>
            </div>
          </div>

          <button onClick={onClose} className="p-1 rounded text-slate-400 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Selector Tabs */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-black/40 border border-white/[0.06] text-xs font-medium">
          <button
            onClick={() => setMode('export')}
            className={`py-2 rounded-lg flex items-center justify-center space-x-2 transition-all ${
              mode === 'export'
                ? 'bg-indigo-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Encrypted Backup</span>
          </button>
          <button
            onClick={() => setMode('import')}
            className={`py-2 rounded-lg flex items-center justify-center space-x-2 transition-all ${
              mode === 'import'
                ? 'bg-cyan-600 text-white shadow-md'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import Encrypted Backup</span>
          </button>
        </div>

        {/* EXPORT TAB */}
        {mode === 'export' ? (
          <form onSubmit={handleExport} className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-[11px] leading-relaxed">
              All servers, groups, SSH keypairs, and encrypted credentials will be wrapped in an authenticated AES-256-GCM envelope. You will need your password to restore this file.
            </div>

            {exportStatus && (
              <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-start space-x-2 text-[11px]">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
                <span className="break-all">{exportStatus}</span>
              </div>
            )}

            <div>
              <label className="block text-slate-300 font-medium mb-1">
                Encryption Master Password
              </label>
              <input
                type="password"
                required
                placeholder="Choose a strong password (min 6 chars)"
                value={exportPassword}
                onChange={(e) => setExportPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Confirm Password</label>
              <input
                type="password"
                required
                placeholder="Re-enter password"
                value={exportConfirm}
                onChange={(e) => setExportConfirm(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 font-medium"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={exportLoading}
                className="px-5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium shadow-md shadow-indigo-600/30 transition-all"
              >
                {exportLoading ? 'Encrypting...' : 'Export & Save File'}
              </button>
            </div>
          </form>
        ) : (
          /* IMPORT TAB */
          <form onSubmit={handleImport} className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-300 text-[11px] leading-relaxed">
              Select your `.nexuskey` backup file. Once decrypted, credentials will be immediately imported and re-secured using your machine's OS keyring.
            </div>

            {importStatus && (
              <div className="p-3 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 space-y-1 text-xs">
                <div className="font-semibold flex items-center space-x-1.5 text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Restore Completed Successfully!</span>
                </div>
                <div className="text-[11px] text-emerald-300/90 pl-5">
                  • {importStatus.serversImported} servers imported<br />
                  • {importStatus.keysImported} SSH keys restored<br />
                  • {importStatus.groupsImported} server groups restored
                </div>
              </div>
            )}

            {importError && (
              <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 flex items-start space-x-2 text-xs">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <span>{importError}</span>
              </div>
            )}

            <div>
              <label className="block text-slate-300 font-medium mb-1">
                Backup Decryption Password
              </label>
              <input
                type="password"
                required
                placeholder="Enter password used during export"
                value={importPassword}
                onChange={(e) => setImportPassword(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 font-medium"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={importLoading}
                className="px-5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-medium shadow-md shadow-cyan-600/30 transition-all"
              >
                {importLoading ? 'Decrypting...' : 'Select File & Restore'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
