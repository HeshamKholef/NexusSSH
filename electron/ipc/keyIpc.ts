import { ipcMain, dialog, BrowserWindow } from 'electron';
import fs from 'fs';
import path from 'path';
import { DatabaseService } from '../services/DatabaseService';
import { KeygenService } from '../services/KeygenService';

export function registerKeyIpc(): void {
  const db = DatabaseService.getInstance();
  const keygen = KeygenService.getInstance();

  ipcMain.handle('key:list', async () => {
    return db.getKeys();
  });

  ipcMain.handle(
    'key:generate',
    async (
      _,
      opts: { type: 'ed25519' | 'rsa'; comment?: string; bits?: number; passphrase?: string }
    ) => {
      if (opts.type === 'ed25519') {
        return keygen.generateEd25519(opts.comment, opts.passphrase);
      } else {
        return keygen.generateRsa(opts.bits || 2048, opts.comment, opts.passphrase);
      }
    }
  );

  ipcMain.handle('key:validate', async (_, opts: { privateKey: string; passphrase?: string }) => {
    return keygen.parseKey(opts.privateKey, opts.passphrase);
  });

  ipcMain.handle('key:save', async (_, key: any, privateKeyText?: string, passphrase?: string) => {
    db.saveKey(key, privateKeyText, passphrase);
    return true;
  });

  ipcMain.handle('key:delete', async (_, id: string) => {
    db.deleteKey(id);
    return true;
  });

  // Native File Picker for selecting private key from disk
  ipcMain.handle('key:browseFile', async () => {
    const focusedWindow = BrowserWindow.getFocusedWindow();
    const res = await dialog.showOpenDialog(focusedWindow!, {
      title: 'Select SSH Private Key File',
      properties: ['openFile'],
      filters: [
        {
          name: 'SSH Private Keys (*.pem, *.key, id_*, *.ppk)',
          extensions: ['*', 'pem', 'key', 'ppk'],
        },
        { name: 'All Files (*.*)', extensions: ['*'] },
      ],
    });

    if (res.canceled || res.filePaths.length === 0) {
      return null;
    }

    const filePath = res.filePaths[0];
    const fileName = path.basename(filePath);
    const content = fs.readFileSync(filePath, 'utf8');

    return {
      filePath,
      fileName,
      content,
    };
  });
}
