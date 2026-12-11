import { ipcMain, dialog, BrowserWindow } from 'electron';
import fs from 'fs';
import { ExportImportService } from '../services/ExportImportService';

export function registerBackupIpc(): void {
  const exportImport = ExportImportService.getInstance();

  ipcMain.handle('backup:export', async (_, { masterPassword }: { masterPassword: string }) => {
    const focusedWindow = BrowserWindow.getFocusedWindow();
    const dateStr = new Date().toISOString().slice(0, 10);
    const saveResult = await dialog.showSaveDialog(focusedWindow!, {
      title: 'Export Encrypted NexusSSH Configuration',
      defaultPath: `nexusssh-encrypted-backup-${dateStr}.nexuskey`,
      filters: [
        { name: 'NexusSSH Encrypted Backup (*.nexuskey)', extensions: ['nexuskey'] },
        { name: 'JSON Files (*.json)', extensions: ['json'] },
      ],
    });

    if (saveResult.canceled || !saveResult.filePath) {
      return { canceled: true };
    }

    const envelope = exportImport.exportEncrypted(masterPassword);
    fs.writeFileSync(saveResult.filePath, JSON.stringify(envelope, null, 2), 'utf8');

    return {
      success: true,
      filePath: saveResult.filePath,
    };
  });

  ipcMain.handle('backup:import', async (_, { masterPassword }: { masterPassword: string }) => {
    const focusedWindow = BrowserWindow.getFocusedWindow();
    const openResult = await dialog.showOpenDialog(focusedWindow!, {
      title: 'Import Encrypted NexusSSH Configuration',
      filters: [
        { name: 'NexusSSH Encrypted Backup (*.nexuskey, *.json)', extensions: ['nexuskey', 'json'] },
      ],
      properties: ['openFile'],
    });

    if (openResult.canceled || openResult.filePaths.length === 0) {
      return { canceled: true };
    }

    const filePath = openResult.filePaths[0];
    const fileContent = fs.readFileSync(filePath, 'utf8');
    const envelope = JSON.parse(fileContent);

    const stats = exportImport.importEncrypted(envelope, masterPassword);

    return {
      success: true,
      ...stats,
    };
  });
}
