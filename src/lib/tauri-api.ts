// NexusSSH — Tauri API layer.
//
// Method-for-method mirror of the Electron preload surface
// (`window.electronAPI`, see electron/preload.ts and src/vite-env.d.ts),
// implemented on top of Tauri's invoke() / listen().
//
// The frontend port is a mechanical swap: replace
//   window.electronAPI.<method>(...)
// with
//   tauriApi.<method>(...)
// (import { tauriApi } from './lib/tauri-api' — or '@/lib/tauri-api').
// Signatures, parameter order, and return types are identical to the
// Electron API, so no call site needs restructuring.
//
// Event subscriptions (onSSHData / onSSHStatus / onHostKeyVerify /
// onTransferProgress) return an unsubscribe function, exactly like the
// Electron versions. Under the hood they use Tauri's `listen()`; the
// backend emits the same event names ("ssh:data", "ssh:status",
// "ssh:host-key-verify", "sftp:transfer-progress").
// NOTE: listen() is async, so the unsubscribe function is only available
// after the promise resolves — the wrapper keeps a `listening` flag and
// unregisters as soon as the listener is ready. Call sites that
// unsubscribe synchronously in a useEffect cleanup still work: the
// listener is removed once registered.

import { invoke } from '@tauri-apps/api/core';
import { listen, type UnlistenFn } from '@tauri-apps/api/event';

// ---------------------------------------------------------------------------
// Types (mirrors src/types/index.ts; kept local so this file is self-contained)
// ---------------------------------------------------------------------------

export interface Server {
  id: string;
  name: string;
  hostname: string;
  port: number;
  username: string;
  authType: 'password' | 'key' | 'agent';
  keyId?: string;
  groupId?: string;
  tags: string[];
  color?: string;
  icon?: string;
  notes?: string;
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ServerGroup {
  id: string;
  name: string;
  color?: string;
  createdAt: string;
}

export interface SSHKey {
  id: string;
  name: string;
  type: 'ed25519' | 'rsa' | 'ecdsa';
  publicKey: string;
  hasPassphrase: boolean;
  createdAt: string;
}

export interface ConnectionHistoryItem {
  id: string;
  serverId?: string;
  serverName: string;
  hostname: string;
  port: number;
  username: string;
  connectedAt: string;
}

export interface SFTPFileItem {
  name: string;
  path: string;
  size: number;
  isDirectory: boolean;
  mtime: number;
  permissions?: string;
  owner?: number | string;
  group?: number | string;
}

export interface ConnectSshOpts {
  sessionId: string;
  serverId?: string;
  serverName?: string;
  hostname: string;
  port: number;
  username: string;
  authType: 'password' | 'key' | 'agent';
  password?: string;
  keyId?: string;
  privateKey?: string;
  passphrase?: string;
  cols?: number;
  rows?: number;
  keepaliveInterval?: number;
}

export interface HostKeyVerifyData {
  verificationId: string;
  sessionId: string;
  hostname: string;
  port: number;
  algorithm: string;
  fingerprint: string;
  isChanged?: boolean;
  knownFingerprint?: string;
}

export interface TransferProgressData {
  transferId: string;
  transferred?: number;
  total?: number;
  speed?: number;
  progress?: number;
  status?: 'queued' | 'transferring' | 'completed' | 'failed' | 'cancelled';
  error?: string;
}

export interface AuthStatus {
  isLockEnabled: boolean;
  is2FaEnabled: boolean;
}

export interface AuthResult {
  success: boolean;
  error?: string;
}

export interface KeyFilePick {
  filePath: string;
  fileName: string;
  content: string;
}

export interface GenerateKeyOpts {
  type: 'ed25519' | 'rsa';
  comment?: string;
  bits?: number;
  passphrase?: string;
}

// ---------------------------------------------------------------------------
// Event subscription helper — mirrors the Electron on* methods.
// ---------------------------------------------------------------------------

function subscribe<T>(event: string, callback: (data: T) => void): () => void {
  let unlisten: UnlistenFn | null = null;
  let cancelled = false;
  listen<T>(event, (e) => callback(e.payload)).then((fn) => {
    if (cancelled) {
      fn();
    } else {
      unlisten = fn;
    }
  });
  return () => {
    cancelled = true;
    if (unlisten) unlisten();
  };
}

// ---------------------------------------------------------------------------
// Clipboard auto-clear (inventory §6): the setting lives in settings as
// clearClipboardTimeout (seconds, 0 = disabled). The app calls
// setClipboardAutoClearTimeout() after loading settings; copyToClipboard
// then clears the clipboard that long after each copy. (In v1.0.0 this
// setting was stored but never enforced anywhere.)
// ---------------------------------------------------------------------------

let clipboardAutoClearSeconds = 0;
let clipboardClearTimer: ReturnType<typeof setTimeout> | null = null;

export function setClipboardAutoClearTimeout(seconds: number): void {
  clipboardAutoClearSeconds = Number(seconds) || 0;
}

// ---------------------------------------------------------------------------
// The API object — same method names and signatures as window.electronAPI.
// ---------------------------------------------------------------------------

export const tauriApi = {
  // Server profiles
  listServers: (): Promise<Server[]> => invoke('list_servers'),
  getServer: (id: string): Promise<Server | null> =>
    invoke('get_server', { id }),
  saveServer: (server: Server, passwordCredential?: string): Promise<boolean> =>
    invoke('save_server', { server, passwordCredential }),
  deleteServer: (id: string): Promise<boolean> =>
    invoke('delete_server', { id }),

  // Groups
  listGroups: (): Promise<ServerGroup[]> => invoke('list_groups'),
  saveGroup: (group: ServerGroup): Promise<boolean> =>
    invoke('save_group', { group }),
  deleteGroup: (id: string): Promise<boolean> =>
    invoke('delete_group', { id }),

  // SSH Keys
  listKeys: (): Promise<SSHKey[]> => invoke('list_keys'),
  browseKeyFile: (): Promise<KeyFilePick | null> => invoke('browse_key_file'),
  generateKey: (opts: GenerateKeyOpts): Promise<any> =>
    invoke('generate_key', { opts }),
  validateKey: (opts: { privateKey: string; passphrase?: string }): Promise<any> =>
    invoke('validate_key', { opts }),
  saveKey: (key: SSHKey, privateKeyText?: string, passphrase?: string): Promise<boolean> =>
    invoke('save_key', { key, privateKeyText, passphrase }),
  deleteKey: (id: string): Promise<boolean> => invoke('delete_key', { id }),

  // SSH Session
  connectSSH: (opts: ConnectSshOpts): Promise<boolean> =>
    invoke('connect_ssh', { opts }),
  disconnectSSH: (sessionId: string): Promise<boolean> =>
    invoke('disconnect_ssh', { sessionId }),
  writeSSH: (sessionId: string, data: string): Promise<void> =>
    invoke('write_ssh', { sessionId, data }),
  resizeSSH: (sessionId: string, cols: number, rows: number): Promise<void> =>
    invoke('resize_ssh', { sessionId, cols, rows }),
  respondHostKey: (verificationId: string, trust: boolean): Promise<void> =>
    invoke('respond_host_key', { verificationId, trust }),

  onSSHData: (callback: (data: { sessionId: string; data: string }) => void): (() => void) =>
    subscribe('ssh:data', callback),
  onSSHStatus: (
    callback: (data: { sessionId: string; status: string; error?: string }) => void,
  ): (() => void) => subscribe('ssh:status', callback),
  onHostKeyVerify: (callback: (data: HostKeyVerifyData) => void): (() => void) =>
    subscribe('ssh:host-key-verify', callback),

  // SFTP Operations
  listRemoteSFTP: (sessionId: string, remotePath: string): Promise<SFTPFileItem[]> =>
    invoke('list_remote_sftp', { sessionId, remotePath }),
  mkdirRemoteSFTP: (sessionId: string, remotePath: string): Promise<void> =>
    invoke('mkdir_remote_sftp', { sessionId, remotePath }),
  renameRemoteSFTP: (sessionId: string, oldPath: string, newPath: string): Promise<void> =>
    invoke('rename_remote_sftp', { sessionId, oldPath, newPath }),
  deleteRemoteSFTP: (sessionId: string, remotePath: string, isDirectory: boolean): Promise<void> =>
    invoke('delete_remote_sftp', { sessionId, remotePath, isDirectory }),
  uploadSFTP: (transferId: string, sessionId: string, localPath: string, remotePath: string): Promise<void> =>
    invoke('upload_sftp', { transferId, sessionId, localPath, remotePath }),
  downloadSFTP: (transferId: string, sessionId: string, remotePath: string, localPath: string): Promise<void> =>
    invoke('download_sftp', { transferId, sessionId, remotePath, localPath }),

  // Local File System
  listLocalFiles: (localPath: string): Promise<SFTPFileItem[]> =>
    invoke('list_local_files', { localPath }),
  mkdirLocal: (dirPath: string): Promise<void> =>
    invoke('mkdir_local', { dirPath }),
  renameLocal: (oldPath: string, newPath: string): Promise<void> =>
    invoke('rename_local', { oldPath, newPath }),
  deleteLocal: (targetPath: string, isDirectory: boolean): Promise<void> =>
    invoke('delete_local', { targetPath, isDirectory }),
  getDefaultPaths: (): Promise<{ home: string; downloads: string }> =>
    invoke('get_default_paths'),

  onTransferProgress: (callback: (data: TransferProgressData) => void): (() => void) =>
    subscribe('sftp:transfer-progress', callback),

  // Encrypted Backup & Restore
  exportEncrypted: (masterPassword: string): Promise<any> =>
    invoke('export_encrypted', { masterPassword }),
  importEncrypted: (masterPassword: string): Promise<any> =>
    invoke('import_encrypted', { masterPassword }),

  // Security & 2FA
  getAuthStatus: (): Promise<AuthStatus> => invoke('get_auth_status'),
  verifyAuth: (params: { password?: string; code2Fa?: string }): Promise<AuthResult> =>
    invoke('verify_auth', { params }),
  setMasterPassword: (password: string): Promise<AuthResult> =>
    invoke('set_master_password', { password }),
  disableMasterPassword: (currentPassword: string): Promise<AuthResult> =>
    invoke('disable_master_password', { currentPassword }),
  generate2Fa: (): Promise<{ secret: string; qrDataUrl: string }> =>
    invoke('generate_2fa'),
  enable2Fa: (secret: string, verificationCode: string): Promise<AuthResult> =>
    invoke('enable_2fa', { secret, verificationCode }),
  disable2Fa: (): Promise<{ success: boolean }> => invoke('disable_2fa'),

  // History & Settings
  listHistory: (): Promise<ConnectionHistoryItem[]> => invoke('list_history'),
  clearHistory: (): Promise<boolean> => invoke('clear_history'),
  getSettings: (): Promise<Record<string, string>> => invoke('get_settings'),
  saveSetting: (key: string, value: string): Promise<boolean> =>
    invoke('save_setting', { key, value }),

  // Clipboard & Window controls
  // (Same fallback behaviour as the Electron preload: prefer the web
  // Clipboard API, fall back to the backend command.)
  copyToClipboard: (text: string): void => {
    if (typeof text === 'string' && text.length > 0) {
      try {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(text).catch(() => {});
        }
      } catch {
        /* ignore */
      }
      invoke('clipboard_write', { text }).catch(() => {});
      if (clipboardAutoClearSeconds > 0) {
        if (clipboardClearTimer) clearTimeout(clipboardClearTimer);
        clipboardClearTimer = setTimeout(() => {
          invoke('clipboard_clear').catch(() => {});
        }, clipboardAutoClearSeconds * 1000);
      }
    }
  },
  readClipboard: async (): Promise<string> => {
    try {
      const text = await invoke<string>('clipboard_read');
      if (typeof text === 'string' && text.length > 0) return text;
    } catch {
      /* fall through to the web Clipboard API */
    }
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
        return (await navigator.clipboard.readText()) || '';
      }
    } catch {
      /* ignore */
    }
    return '';
  },
  readClipboardAsync: async (): Promise<string> => {
    try {
      const text = await invoke<string>('clipboard_read');
      if (typeof text === 'string' && text.length > 0) return text;
    } catch {
      /* ignore */
    }
    return '';
  },
  clearClipboard: (): void => {
    invoke('clipboard_clear').catch(() => {});
  },
  openExternal: (url: string): Promise<boolean> =>
    invoke('shell_open_external', { url }),
  minimizeWindow: (): Promise<void> => invoke('window_minimize'),
  maximizeWindow: (): Promise<void> => invoke('window_maximize'),
  closeWindow: (): Promise<void> => invoke('window_close'),
};

export type TauriApi = typeof tauriApi;
export default tauriApi;
