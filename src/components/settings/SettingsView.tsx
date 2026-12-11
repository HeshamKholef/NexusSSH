import React, { useState, useEffect } from 'react';
import {
  Settings as SettingsIcon,
  Shield,
  Terminal,
  Clock,
  Trash2,
  Download,
  Lock,
  QrCode,
  CheckCircle2,
  AlertCircle,
  KeyRound,
  ShieldAlert,
  Palette,
  MousePointer,
  Check,
  Zap,
  Sliders,
  Database,
  Layers,
  Copy,
  ClipboardPaste,
} from 'lucide-react';
import { AppSettings } from '../../types';
import { TERMINAL_THEMES } from '../terminal/TerminalThemes';
import { tauriApi } from '@/lib/tauri-api';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (newSettings: Partial<AppSettings>) => void;
  onOpenBackup: () => void;
  onClearHistory: () => void;
  onOpenTwoFactor: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onUpdateSettings,
  onOpenBackup,
  onClearHistory,
  onOpenTwoFactor,
}) => {
  const [activeTab, setActiveTab] = useState<'terminal' | 'security' | 'network'>('terminal');
  const [historyCleared, setHistoryCleared] = useState(false);
  const [securityStatus, setSecurityStatus] = useState<{ isLockEnabled: boolean; is2FaEnabled: boolean }>({
    isLockEnabled: false,
    is2FaEnabled: false,
  });

  // Password set/disable dialogs
  const [showSetPasswordModal, setShowSetPasswordModal] = useState(false);
  const [newMasterPassword, setNewMasterPassword] = useState('');
  const [confirmMasterPassword, setConfirmMasterPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');

  const [showDisablePasswordModal, setShowDisablePasswordModal] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [disableError, setDisableError] = useState('');

  const loadSecurityStatus = () => {
    tauriApi.getAuthStatus().then((status) => {
      setSecurityStatus(status);
    });
  };

  useEffect(() => {
    loadSecurityStatus();
  }, []);

  const handleClearHistory = async () => {
    if (confirm('Clear all connection history?')) {
      await onClearHistory();
      setHistoryCleared(true);
      setTimeout(() => setHistoryCleared(false), 2000);
    }
  };

  const handleSaveMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMasterPassword || newMasterPassword.length < 4) {
      setPasswordError('Password must be at least 4 characters long');
      return;
    }
    if (newMasterPassword !== confirmMasterPassword) {
      setPasswordError('Passwords do not match');
      return;
    }

    const res = await tauriApi.setMasterPassword(newMasterPassword);
    if (res.success) {
      setShowSetPasswordModal(false);
      setNewMasterPassword('');
      setConfirmMasterPassword('');
      setPasswordError('');
      loadSecurityStatus();
    } else {
      setPasswordError(res.error || 'Failed to set password');
    }
  };

  const handleDisableMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await tauriApi.disableMasterPassword(currentPassword);
    if (res.success) {
      setShowDisablePasswordModal(false);
      setCurrentPassword('');
      setDisableError('');
      loadSecurityStatus();
    } else {
      setDisableError(res.error || 'Incorrect password');
    }
  };

  const handleDisable2Fa = async () => {
    if (confirm('Disable Two-Factor Authentication (2FA)?')) {
      await tauriApi.disable2Fa();
      loadSecurityStatus();
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-[#0c0e15] max-w-5xl mx-auto select-none">
      {/* Header */}
      <div className="pb-4 border-b border-white/[0.08] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600/20 text-indigo-400 flex items-center justify-center border border-indigo-500/30">
              <SettingsIcon className="w-4 h-4" />
            </div>
            <span>Application Preferences</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Tailor terminal copy/paste, visual themes, authentication, and SSH networking
          </p>
        </div>

        {/* Category Navigation Tabs */}
        <div className="flex items-center p-1 rounded-xl bg-black/40 border border-white/[0.08] space-x-1">
          <button
            onClick={() => setActiveTab('terminal')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'terminal'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-semibold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
            }`}
          >
            <Terminal className="w-3.5 h-3.5 text-cyan-400" />
            <span>Terminal & Copy/Paste</span>
          </button>

          <button
            onClick={() => setActiveTab('security')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'security'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-semibold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
            }`}
          >
            <Shield className="w-3.5 h-3.5 text-emerald-400" />
            <span>Security & Lock</span>
          </button>

          <button
            onClick={() => setActiveTab('network')}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              activeTab === 'network'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30 font-semibold'
                : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
            }`}
          >
            <Clock className="w-3.5 h-3.5 text-amber-400" />
            <span>Network & Data</span>
          </button>
        </div>
      </div>

      {/* TAB 1: TERMINAL & COPY/PASTE */}
      {activeTab === 'terminal' && (
        <div className="space-y-6 animate-fade-in">
          {/* Dedicated Copy & Paste Engine Panel */}
          <div className="glass-card rounded-2xl p-5 border border-indigo-500/30 bg-gradient-to-b from-indigo-950/20 to-transparent space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-lg bg-cyan-500/20 text-cyan-300 flex items-center justify-center border border-cyan-500/30 shadow-sm shadow-cyan-500/20">
                  <Copy className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-100 flex items-center space-x-2">
                    <span>Fast Copy & Paste Engine</span>
                    <span className="px-2 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-300 text-[10px] font-mono">
                      PuTTY / Unix Mode
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Configure mouse text selection and right-click paste behaviors
                  </p>
                </div>
              </div>

              {/* Live Status Badge */}
              <div className="hidden sm:flex items-center space-x-2 px-3 py-1 rounded-lg bg-black/40 border border-white/[0.08] text-[11px] font-mono">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                <span className="text-slate-300">
                  {settings.copyOnSelect ? 'Select to Copy' : 'Standard Copy'} |{' '}
                  {settings.rightClickAction === 'paste' ? 'Right-Click: Direct Paste' : 'Right-Click: Menu'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
              {/* Feature 1: Copy on Select Toggle Card */}
              <div
                onClick={() => onUpdateSettings({ copyOnSelect: !settings.copyOnSelect })}
                className={`p-4 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                  settings.copyOnSelect
                    ? 'bg-cyan-950/25 border-cyan-500/40 shadow-md shadow-cyan-500/10'
                    : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div className="flex items-center space-x-2.5">
                    <MousePointer className={`w-4 h-4 ${settings.copyOnSelect ? 'text-cyan-400' : 'text-slate-400'}`} />
                    <span className="text-xs font-semibold text-slate-200">Copy on Select</span>
                  </div>

                  {/* Modern Toggle Switch */}
                  <div
                    className={`w-10 h-5.5 flex items-center rounded-full p-0.5 transition-colors ${
                      settings.copyOnSelect ? 'bg-cyan-500' : 'bg-slate-700'
                    }`}
                  >
                    <div
                      className={`bg-white w-4.5 h-4.5 rounded-full shadow-md transform transition-transform ${
                        settings.copyOnSelect ? 'translate-x-4.5' : 'translate-x-0'
                      }`}
                    />
                  </div>
                </div>

                <p className="text-[11px] text-slate-400 mt-2.5 leading-relaxed">
                  Automatically copies any selected or highlighted terminal text straight into the system clipboard. No Ctrl+C needed.
                </p>

                <div className="mt-3 pt-2.5 border-t border-white/[0.06] flex items-center justify-between text-[10px] font-mono">
                  <span className="text-slate-500">SELECTION STATUS</span>
                  <span className={settings.copyOnSelect ? 'text-cyan-300 font-bold' : 'text-slate-500'}>
                    {settings.copyOnSelect ? 'ENABLED (INSTANT)' : 'DISABLED'}
                  </span>
                </div>
              </div>

              {/* Feature 2: Right Click Action Selector Card */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-3">
                <div className="flex items-center space-x-2.5">
                  <ClipboardPaste className="w-4 h-4 text-pink-400" />
                  <span className="text-xs font-semibold text-slate-200">Right-Click Action</span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ rightClickAction: 'paste' })}
                    className={`p-2.5 rounded-lg border text-left transition-all ${
                      settings.rightClickAction === 'paste'
                        ? 'bg-indigo-600/30 border-indigo-500/60 text-white shadow-sm'
                        : 'bg-black/30 border-white/[0.06] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">Direct Paste</span>
                      {settings.rightClickAction === 'paste' && (
                        <Check className="w-3.5 h-3.5 text-cyan-300" />
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">PuTTY style instant clipboard paste</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ rightClickAction: 'menu' })}
                    className={`p-2.5 rounded-lg border text-left transition-all ${
                      settings.rightClickAction !== 'paste'
                        ? 'bg-indigo-600/30 border-indigo-500/60 text-white shadow-sm'
                        : 'bg-black/30 border-white/[0.06] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold">Context Menu</span>
                      {settings.rightClickAction !== 'paste' && (
                        <Check className="w-3.5 h-3.5 text-cyan-300" />
                      )}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1">Show Copy, Paste, Clear menu</p>
                  </button>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Choose whether right-clicking immediately pastes from the clipboard or displays the terminal context menu.
                </p>
              </div>
            </div>
          </div>

          {/* Color Schemes Grid */}
          <div className="glass-card rounded-2xl p-5 border border-white/[0.08] space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-sm font-semibold text-slate-200">
                <Palette className="w-4 h-4 text-pink-400" />
                <span>14 OP Terminal Color Schemes</span>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                Active: <span className="text-pink-300 font-bold">{TERMINAL_THEMES[settings.terminalTheme || 'cyberpunk']?.name}</span>
              </span>
            </div>

            <p className="text-xs text-slate-400">
              Pick your default terminal theme. Changes save permanently across all sessions.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-1">
              {Object.entries(TERMINAL_THEMES).map(([key, item]) => {
                const isSelected = (settings.terminalTheme || 'cyberpunk') === key;
                return (
                  <button
                    key={key}
                    onClick={() => onUpdateSettings({ terminalTheme: key })}
                    className={`p-2.5 rounded-xl border flex flex-col items-center justify-between text-center transition-all ${
                      isSelected
                        ? 'bg-indigo-600/30 border-cyan-400 shadow-md shadow-cyan-500/20 scale-[1.02]'
                        : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.06] hover:border-white/[0.12]'
                    }`}
                  >
                    <div className="flex items-center space-x-1 mb-2">
                      <span
                        className="w-3.5 h-3.5 rounded-full border border-black/40 shadow-sm"
                        style={{ backgroundColor: item.badgeColor }}
                      />
                      <span
                        className="w-2 h-2 rounded-full opacity-60"
                        style={{ backgroundColor: item.theme.cyan || item.theme.blue }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-slate-200 truncate w-full">
                      {item.name}
                    </span>
                    {isSelected && (
                      <span className="mt-1.5 px-1.5 py-0.2 text-[9px] font-bold rounded bg-cyan-500/20 text-cyan-300 font-mono">
                        SELECTED
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Typography & Cursor Display */}
          <div className="glass-card rounded-2xl p-5 border border-white/[0.08] space-y-4">
            <div className="flex items-center space-x-2 text-sm font-semibold text-slate-200">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <span>Typography & Cursor Display</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1.5">Font Family</label>
                <select
                  value={settings.terminalFont}
                  onChange={(e) => onUpdateSettings({ terminalFont: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-[#161a26] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="'JetBrains Mono', monospace">JetBrains Mono</option>
                  <option value="'Courier New', monospace">Courier New</option>
                  <option value="Consolas, monospace">Consolas</option>
                  <option value="monospace">System Monospace</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1.5">Font Size ({settings.terminalFontSize}px)</label>
                <div className="flex items-center space-x-2">
                  <input
                    type="range"
                    min={11}
                    max={26}
                    value={settings.terminalFontSize}
                    onChange={(e) => onUpdateSettings({ terminalFontSize: Number(e.target.value) })}
                    className="w-full accent-indigo-500 cursor-pointer"
                  />
                  <span className="px-2.5 py-1 rounded-lg bg-black/40 border border-white/[0.08] font-mono text-slate-200 text-xs">
                    {settings.terminalFontSize}px
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1.5">Cursor Style</label>
                <select
                  value={settings.cursorStyle}
                  onChange={(e) => onUpdateSettings({ cursorStyle: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl bg-[#161a26] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  <option value="block">Block (Solid)</option>
                  <option value="underline">Underline</option>
                  <option value="bar">Bar (Vertical Line)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-2">
              <div>
                <label className="block text-slate-300 font-medium mb-1.5">Scrollback Buffer History</label>
                <select
                  value={settings.scrollback}
                  onChange={(e) => onUpdateSettings({ scrollback: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-[#161a26] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  <option value={1000}>1,000 lines</option>
                  <option value={5000}>5,000 lines (Standard)</option>
                  <option value={10000}>10,000 lines</option>
                  <option value={50000}>50,000 lines (Extended)</option>
                </select>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-white/[0.02] border border-white/[0.06] mt-2 sm:mt-0">
                <div>
                  <span className="text-xs font-medium text-slate-200">Blinking Cursor</span>
                  <p className="text-[11px] text-slate-400">Pulsing cursor animation</p>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ cursorBlink: !settings.cursorBlink })}
                  className={`w-10 h-5.5 flex items-center rounded-full p-0.5 transition-colors ${
                    settings.cursorBlink ? 'bg-indigo-600' : 'bg-slate-700'
                  }`}
                >
                  <div
                    className={`bg-white w-4.5 h-4.5 rounded-full shadow-md transform transition-transform ${
                      settings.cursorBlink ? 'translate-x-4.5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SECURITY & APP LOCK */}
      {activeTab === 'security' && (
        <div className="space-y-6 animate-fade-in">
          <div className="glass-card rounded-2xl p-5 border border-white/[0.08] space-y-4">
            <div className="flex items-center space-x-2 text-sm font-semibold text-slate-200">
              <Lock className="w-4 h-4 text-cyan-400" />
              <span>Application Startup Lock & Two-Factor Authentication</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Master Password */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">Startup Master Password</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      securityStatus.isLockEnabled
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        : 'bg-slate-700/40 text-slate-400'
                    }`}
                  >
                    {securityStatus.isLockEnabled ? 'ENABLED' : 'DISABLED'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Require a password on startup to decrypt the library and protect stored servers.
                </p>

                {securityStatus.isLockEnabled ? (
                  <button
                    onClick={() => {
                      setDisableError('');
                      setShowDisablePasswordModal(true);
                    }}
                    className="w-full py-2 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-medium transition-colors"
                  >
                    Disable Master Password
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setPasswordError('');
                      setShowSetPasswordModal(true);
                    }}
                    className="w-full py-2 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-md shadow-indigo-600/30 transition-all"
                  >
                    Set Up Master Password
                  </button>
                )}
              </div>

              {/* 2FA Card */}
              <div className="p-4 rounded-xl bg-white/[0.02] border border-white/[0.06] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">Two-Factor Authentication (2FA)</span>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                      securityStatus.is2FaEnabled
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                        : 'bg-slate-700/40 text-slate-400'
                    }`}
                  >
                    {securityStatus.is2FaEnabled ? 'ENABLED' : 'DISABLED'}
                  </span>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Require a 6-digit TOTP code from Google Authenticator, Microsoft, or Authy on launch.
                </p>

                {securityStatus.is2FaEnabled ? (
                  <button
                    onClick={handleDisable2Fa}
                    className="w-full py-2 px-3 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-medium transition-colors"
                  >
                    Disable 2FA
                  </button>
                ) : (
                  <button
                    onClick={onOpenTwoFactor}
                    className="w-full py-2 px-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-medium shadow-md shadow-cyan-600/30 transition-all flex items-center justify-center space-x-1.5"
                  >
                    <QrCode className="w-3.5 h-3.5" />
                    <span>Configure 2FA (Scan QR)</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* OS keyring banner & Clipboard auto-clear */}
          <div className="glass-card rounded-2xl p-5 border border-white/[0.08] space-y-4">
            <div className="flex items-center space-x-2 text-sm font-semibold text-slate-200">
              <Shield className="w-4 h-4 text-emerald-400" />
              <span>Hardware Credential Encryption & Memory Protection</span>
            </div>

            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 text-xs flex items-center justify-between">
              <div>
                <div className="font-semibold flex items-center space-x-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>OS Keyring — System Secret Service</span>
                </div>
                <p className="text-[11px] text-emerald-300/80 mt-0.5">
                  All SSH private keys, credentials, and encrypted server profiles are locked with the OS keyring (AES-256).
                </p>
              </div>
              <span className="px-2 py-1 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] font-bold">
                KEYRING ACTIVE
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs pt-1">
              <div>
                <label className="block text-slate-300 font-medium mb-1.5">
                  Clipboard Auto-Clear Memory Protection
                </label>
                <select
                  value={settings.clearClipboardTimeout}
                  onChange={(e) => onUpdateSettings({ clearClipboardTimeout: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-[#161a26] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
                >
                  <option value={0}>Disabled</option>
                  <option value={15}>Clear after 15 seconds</option>
                  <option value={30}>Clear after 30 seconds (Recommended)</option>
                  <option value={60}>Clear after 60 seconds</option>
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Automatically clears sensitive passwords from the clipboard after copying.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: NETWORK & DATA */}
      {activeTab === 'network' && (
        <div className="space-y-6 animate-fade-in">
          <div className="glass-card rounded-2xl p-5 border border-white/[0.08] space-y-4">
            <div className="flex items-center space-x-2 text-sm font-semibold text-slate-200">
              <Clock className="w-4 h-4 text-amber-400" />
              <span>SSH Networking & Keepalive</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1.5">
                  Keepalive Ping Interval (Seconds)
                </label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={settings.keepaliveInterval}
                  onChange={(e) => onUpdateSettings({ keepaliveInterval: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-slate-100 font-mono focus:border-indigo-500 focus:outline-none"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Sends periodic null packets to keep remote SSH connections alive behind NATs and firewalls.
                </p>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1.5">
                  Connection History
                </label>
                <button
                  onClick={handleClearHistory}
                  className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 transition-colors w-full justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>{historyCleared ? 'History Cleared!' : 'Clear Connection History'}</span>
                </button>
                <p className="text-[11px] text-slate-400 mt-1 text-center">
                  Clears recent connections shown on the dashboard.
                </p>
              </div>
            </div>
          </div>

          <div className="glass-card rounded-2xl p-5 border border-white/[0.08] space-y-4">
            <div className="flex items-center space-x-2 text-sm font-semibold text-slate-200">
              <Database className="w-4 h-4 text-indigo-400" />
              <span>Encrypted Backup & Portability</span>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              Export your entire library of server profiles and SSH keys into a password-protected, AES-256 encrypted archive for safe backup or transfer to another device.
            </p>

            <button
              onClick={onOpenBackup}
              className="flex items-center justify-center space-x-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-md shadow-indigo-600/30 transition-all"
            >
              <Download className="w-4 h-4" />
              <span>Launch Encrypted Backup & Restore Tool</span>
            </button>
          </div>
        </div>
      )}

      {/* Password Setup Modal */}
      {showSetPasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-sm bg-[#161a26] border border-white/[0.1] rounded-2xl shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-100">Set Application Master Password</h3>
            <form onSubmit={handleSaveMasterPassword} className="space-y-4 text-xs">
              {passwordError && (
                <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300">
                  {passwordError}
                </div>
              )}
              <div>
                <label className="block text-slate-300 font-medium mb-1">New Password</label>
                <input
                  type="password"
                  required
                  placeholder="Enter master password"
                  value={newMasterPassword}
                  onChange={(e) => setNewMasterPassword(e.target.value)}
                  autoFocus
                  className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-300 font-medium mb-1">Confirm Password</label>
                <input
                  type="password"
                  required
                  placeholder="Re-enter password"
                  value={confirmMasterPassword}
                  onChange={(e) => setConfirmMasterPassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setShowSetPasswordModal(false)}
                  className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium"
                >
                  Save Password
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Disable Password Modal */}
      {showDisablePasswordModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-sm bg-[#161a26] border border-white/[0.1] rounded-2xl shadow-2xl p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-100">Disable Master Password</h3>
            <p className="text-xs text-slate-400">
              Enter your current master password to turn off app lock:
            </p>
            <form onSubmit={handleDisableMasterPassword} className="space-y-4 text-xs">
              {disableError && (
                <div className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300">
                  {disableError}
                </div>
              )}
              <div>
                <input
                  type="password"
                  required
                  placeholder="Enter current password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  autoFocus
                  className="w-full px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-slate-100 focus:border-rose-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setShowDisablePasswordModal(false)}
                  className="px-4 py-2 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-slate-300 font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium"
                >
                  Disable
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
