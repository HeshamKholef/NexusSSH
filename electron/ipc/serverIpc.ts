import { ipcMain } from 'electron';
import { DatabaseService } from '../services/DatabaseService';

export function registerServerIpc(): void {
  const db = DatabaseService.getInstance();

  ipcMain.handle('server:list', async () => {
    return db.getServers();
  });

  ipcMain.handle('server:get', async (_, id: string) => {
    return db.getServer(id);
  });

  ipcMain.handle('server:save', async (_, server: any, passwordCredential?: string) => {
    db.saveServer(server, passwordCredential);
    return true;
  });

  ipcMain.handle('server:delete', async (_, id: string) => {
    db.deleteServer(id);
    return true;
  });

  ipcMain.handle('group:list', async () => {
    return db.getGroups();
  });

  ipcMain.handle('group:save', async (_, group: any) => {
    db.saveGroup(group);
    return true;
  });

  ipcMain.handle('group:delete', async (_, id: string) => {
    db.deleteGroup(id);
    return true;
  });

  ipcMain.handle('history:list', async () => {
    return db.getConnectionHistory();
  });

  ipcMain.handle('history:clear', async () => {
    db.clearConnectionHistory();
    return true;
  });

  ipcMain.handle('settings:get', async () => {
    return db.getSettings();
  });

  ipcMain.handle('settings:save', async (_, key: string, value: string) => {
    db.saveSetting(key, value);
    return true;
  });
}
