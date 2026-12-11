import { ipcMain, app } from 'electron';
import os from 'os';
import path from 'path';
import { SftpService } from '../services/SftpService';

export function registerSftpIpc(): void {
  const sftp = SftpService.getInstance();

  ipcMain.handle('sftp:list', async (_, { sessionId, remotePath }: { sessionId: string; remotePath: string }) => {
    return sftp.listRemote(sessionId, remotePath);
  });

  ipcMain.handle('sftp:mkdir', async (_, { sessionId, remotePath }: { sessionId: string; remotePath: string }) => {
    return sftp.mkdirRemote(sessionId, remotePath);
  });

  ipcMain.handle('sftp:rename', async (_, { sessionId, oldPath, newPath }: { sessionId: string; oldPath: string; newPath: string }) => {
    return sftp.renameRemote(sessionId, oldPath, newPath);
  });

  ipcMain.handle('sftp:delete', async (_, { sessionId, remotePath, isDirectory }: { sessionId: string; remotePath: string; isDirectory: boolean }) => {
    return sftp.deleteRemote(sessionId, remotePath, isDirectory);
  });

  ipcMain.handle('sftp:upload', async (_, { transferId, sessionId, localPath, remotePath }: { transferId: string; sessionId: string; localPath: string; remotePath: string }) => {
    return sftp.upload(transferId, sessionId, localPath, remotePath);
  });

  ipcMain.handle('sftp:download', async (_, { transferId, sessionId, remotePath, localPath }: { transferId: string; sessionId: string; remotePath: string; localPath: string }) => {
    return sftp.download(transferId, sessionId, remotePath, localPath);
  });

  /* Local File System Handlers */
  ipcMain.handle('sftp:listLocal', async (_, localPath: string) => {
    return sftp.listLocal(localPath || os.homedir());
  });

  ipcMain.handle('sftp:mkdirLocal', async (_, dirPath: string) => {
    return sftp.mkdirLocal(dirPath);
  });

  ipcMain.handle('sftp:renameLocal', async (_, { oldPath, newPath }: { oldPath: string; newPath: string }) => {
    return sftp.renameLocal(oldPath, newPath);
  });

  ipcMain.handle('sftp:deleteLocal', async (_, { targetPath, isDirectory }: { targetPath: string; isDirectory: boolean }) => {
    return sftp.deleteLocal(targetPath, isDirectory);
  });

  ipcMain.handle('sftp:getDefaultPaths', async () => {
    const home = os.homedir();
    const downloads = app ? app.getPath('downloads') : path.join(home, 'Downloads');
    return {
      home,
      downloads,
    };
  });
}
