export type AuthType = 'password' | 'key' | 'agent';

export interface Server {
  id: string;
  name: string;
  hostname: string;
  port: number;
  username: string;
  authType: AuthType;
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

export interface HostKey {
  id: string;
  hostname: string;
  port: number;
  algorithm: string;
  fingerprint: string;
  trustedAt: string;
  lastSeenAt: string;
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

export interface SessionTab {
  id: string;
  sessionId: string;
  serverId?: string;
  title: string;
  mode: 'terminal' | 'sftp';
  status: 'connecting' | 'connected' | 'disconnected' | 'error';
  errorMessage?: string;
  hostname: string;
  port: number;
  username: string;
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

export interface TransferItem {
  id: string;
  sessionId: string;
  filename: string;
  localPath: string;
  remotePath: string;
  direction: 'upload' | 'download';
  size: number;
  transferred: number;
  speed: number; // bytes per second
  progress: number; // 0 to 100
  status: 'queued' | 'transferring' | 'completed' | 'failed' | 'cancelled';
  error?: string;
}

export interface AppSettings {
  theme: 'dark' | 'light' | 'system';
  terminalFont: string;
  terminalFontSize: number;
  cursorStyle: 'block' | 'underline' | 'bar';
  cursorBlink: boolean;
  scrollback: number;
  copyOnSelect: boolean;
  clearClipboardTimeout: number; // seconds, 0 = disabled
  appLockEnabled: boolean;
  hasAppLockPassword: boolean;
  defaultDownloadDir: string;
  keepaliveInterval: number; // seconds
  rightClickAction?: 'menu' | 'paste';
  terminalTheme?: string;
}
