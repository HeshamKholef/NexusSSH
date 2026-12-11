import { contextBridge, ipcRenderer } from 'electron';

const electronAPI = {
  // Server profiles
  listServers: () => ipcRenderer.invoke('server:list'),
  getServer: (id: string) => ipcRenderer.invoke('server:get', id),
  saveServer: (server: any, passwordCredential?: string) =>
    ipcRenderer.invoke('server:save', server, passwordCredential),
  deleteServer: (id: string) => ipcRenderer.invoke('server:delete', id),

  // Groups
  listGroups: () => ipcRenderer.invoke('group:list'),
  saveGroup: (group: any) => ipcRenderer.invoke('group:save', group),
  deleteGroup: (id: string) => ipcRenderer.invoke('group:delete', id),

  // SSH Keys
  listKeys: () => ipcRenderer.invoke('key:list'),
  browseKeyFile: () => ipcRenderer.invoke('key:browseFile'),
  generateKey: (opts: { type: 'ed25519' | 'rsa'; comment?: string; bits?: number; passphrase?: string }) =>
    ipcRenderer.invoke('key:generate', opts),
  validateKey: (opts: { privateKey: string; passphrase?: string }) =>
    ipcRenderer.invoke('key:validate', opts),
  saveKey: (key: any, privateKeyText?: string, passphrase?: string) =>
    ipcRenderer.invoke('key:save', key, privateKeyText, passphrase),
  deleteKey: (id: string) => ipcRenderer.invoke('key:delete', id),

  // SSH Session
  connectSSH: (opts: any) => ipcRenderer.invoke('ssh:connect', opts),
  disconnectSSH: (sessionId: string) => ipcRenderer.invoke('ssh:disconnect', sessionId),
  writeSSH: (sessionId: string, data: string) => ipcRenderer.send('ssh:write', { sessionId, data }),
  resizeSSH: (sessionId: string, cols: number, rows: number) =>
    ipcRenderer.send('ssh:resize', { sessionId, cols, rows }),
  respondHostKey: (verificationId: string, trust: boolean) =>
    ipcRenderer.send('ssh:host-key-response', { verificationId, trust }),

  onSSHData: (callback: (data: { sessionId: string; data: string }) => void) => {
    const listener = (_: any, val: any) => callback(val);
    ipcRenderer.on('ssh:data', listener);
    return () => ipcRenderer.removeListener('ssh:data', listener);
  },
  onSSHStatus: (callback: (data: { sessionId: string; status: string; error?: string }) => void) => {
    const listener = (_: any, val: any) => callback(val);
    ipcRenderer.on('ssh:status', listener);
    return () => ipcRenderer.removeListener('ssh:status', listener);
  },
  onHostKeyVerify: (callback: (data: any) => void) => {
    const listener = (_: any, val: any) => callback(val);
    ipcRenderer.on('ssh:host-key-verify', listener);
    return () => ipcRenderer.removeListener('ssh:host-key-verify', listener);
  },

  // SFTP Operations
  listRemoteSFTP: (sessionId: string, remotePath: string) =>
    ipcRenderer.invoke('sftp:list', { sessionId, remotePath }),
  mkdirRemoteSFTP: (sessionId: string, remotePath: string) =>
    ipcRenderer.invoke('sftp:mkdir', { sessionId, remotePath }),
  renameRemoteSFTP: (sessionId: string, oldPath: string, newPath: string) =>
    ipcRenderer.invoke('sftp:rename', { sessionId, oldPath, newPath }),
  deleteRemoteSFTP: (sessionId: string, remotePath: string, isDirectory: boolean) =>
    ipcRenderer.invoke('sftp:delete', { sessionId, remotePath, isDirectory }),
  uploadSFTP: (transferId: string, sessionId: string, localPath: string, remotePath: string) =>
    ipcRenderer.invoke('sftp:upload', { transferId, sessionId, localPath, remotePath }),
  downloadSFTP: (transferId: string, sessionId: string, remotePath: string, localPath: string) =>
    ipcRenderer.invoke('sftp:download', { transferId, sessionId, remotePath, localPath }),

  // Local File System
  listLocalFiles: (localPath: string) => ipcRenderer.invoke('sftp:listLocal', localPath),
  mkdirLocal: (dirPath: string) => ipcRenderer.invoke('sftp:mkdirLocal', dirPath),
  renameLocal: (oldPath: string, newPath: string) => ipcRenderer.invoke('sftp:renameLocal', { oldPath, newPath }),
  deleteLocal: (targetPath: string, isDirectory: boolean) =>
    ipcRenderer.invoke('sftp:deleteLocal', { targetPath, isDirectory }),
  getDefaultPaths: () => ipcRenderer.invoke('sftp:getDefaultPaths'),

  onTransferProgress: (callback: (data: any) => void) => {
    const listener = (_: any, val: any) => callback(val);
    ipcRenderer.on('sftp:transfer-progress', listener);
    return () => ipcRenderer.removeListener('sftp:transfer-progress', listener);
  },

  // Encrypted Backup & Restore
  exportEncrypted: (masterPassword: string) =>
    ipcRenderer.invoke('backup:export', { masterPassword }),
  importEncrypted: (masterPassword: string) =>
    ipcRenderer.invoke('backup:import', { masterPassword }),

  // Security & 2FA
  getAuthStatus: () => ipcRenderer.invoke('auth:getStatus'),
  verifyAuth: (params: { password?: string; code2Fa?: string }) =>
    ipcRenderer.invoke('auth:verify', params),
  setMasterPassword: (password: string) =>
    ipcRenderer.invoke('auth:setPassword', { password }),
  disableMasterPassword: (currentPassword: string) =>
    ipcRenderer.invoke('auth:disablePassword', { currentPassword }),
  generate2Fa: () => ipcRenderer.invoke('auth:generate2Fa'),
  enable2Fa: (secret: string, verificationCode: string) =>
    ipcRenderer.invoke('auth:enable2Fa', { secret, verificationCode }),
  disable2Fa: () => ipcRenderer.invoke('auth:disable2Fa'),

  // History & Settings
  listHistory: () => ipcRenderer.invoke('history:list'),
  clearHistory: () => ipcRenderer.invoke('history:clear'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  saveSetting: (key: string, value: string) => ipcRenderer.invoke('settings:save', key, value),

  // Clipboard & Window controls
  copyToClipboard: (text: string) => {
    if (typeof text === 'string' && text.length > 0) {
      try {
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(text).catch(() => {});
        }
      } catch {}
      ipcRenderer.invoke('clipboard:write', String(text)).catch(() => {});
    }
  },
  readClipboard: async (): Promise<string> => {
    try {
      const text = await ipcRenderer.invoke('clipboard:read');
      if (typeof text === 'string' && text.length > 0) return text;
    } catch {}
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.readText) {
        return (await navigator.clipboard.readText()) || '';
      }
    } catch {}
    return '';
  },
  readClipboardAsync: async (): Promise<string> => {
    try {
      const text = await ipcRenderer.invoke('clipboard:read');
      if (typeof text === 'string' && text.length > 0) return text;
    } catch {}
    return '';
  },
  clearClipboard: () => {
    ipcRenderer.invoke('clipboard:clear').catch(() => {});
  },
  openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
};

contextBridge.exposeInMainWorld('electronAPI', electronAPI);
