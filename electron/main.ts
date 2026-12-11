import { app, BrowserWindow, ipcMain, clipboard } from 'electron';
import path from 'path';
import { DatabaseService } from './services/DatabaseService';
import { registerServerIpc } from './ipc/serverIpc';
import { registerKeyIpc } from './ipc/keyIpc';
import { registerSshIpc } from './ipc/sshIpc';
import { registerSftpIpc } from './ipc/sftpIpc';
import { registerBackupIpc } from './ipc/backupIpc';
import { registerAuthIpc } from './ipc/authIpc';

let mainWindow: BrowserWindow | null = null;

// Native Clipboard IPC handlers
ipcMain.handle('clipboard:write', async (_, text: string) => {
  try {
    if (typeof text === 'string') {
      clipboard.writeText(text);
    }
    return true;
  } catch (err) {
    console.error('Clipboard write error:', err);
    return false;
  }
});

ipcMain.handle('clipboard:read', async () => {
  try {
    return clipboard.readText() || '';
  } catch (err) {
    console.error('Clipboard read error:', err);
    return '';
  }
});

ipcMain.handle('clipboard:clear', async () => {
  try {
    clipboard.clear();
    return true;
  } catch {
    return false;
  }
});

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1300,
    height: 850,
    minWidth: 960,
    minHeight: 640,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#0f1117',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      spellcheck: false,
    },
    show: false,
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // Window control IPC
  ipcMain.on('window:minimize', () => {
    mainWindow?.minimize();
  });

  ipcMain.on('window:maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow?.unmaximize();
    } else {
      mainWindow?.maximize();
    }
  });

  ipcMain.on('window:close', () => {
    mainWindow?.close();
  });

  ipcMain.handle('shell:openExternal', async (_, url: string) => {
    const { shell } = require('electron');
    if (url && (url.startsWith('https://') || url.startsWith('http://'))) {
      shell.openExternal(url);
    }
    return true;
  });

  // Load Dev server URL or production index.html
  const devServerUrl = process.env.VITE_DEV_SERVER_URL;
  if (devServerUrl) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Single instance lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      await DatabaseService.getInstance().init();
      registerServerIpc();
      registerKeyIpc();
      registerSshIpc();
      registerSftpIpc();
      registerBackupIpc();
      registerAuthIpc();

      await createWindow();
    } catch (err) {
      console.error('Failed to initialize application:', err);
      app.quit();
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
}
