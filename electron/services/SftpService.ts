import { SFTPWrapper } from 'ssh2';
import fs from 'fs';
import path from 'path';
import { BrowserWindow } from 'electron';
import { SshService } from './SshService';

export interface SftpEntry {
  name: string;
  path: string;
  size: number;
  isDirectory: boolean;
  mtime: number;
  permissions?: string;
  owner?: number;
  group?: number;
}

export class SftpService {
  private static instance: SftpService;
  private sftpInstances: Map<string, SFTPWrapper> = new Map();
  private sshService: SshService;
  private activeTransfers: Map<string, { cancel: () => void }> = new Map();

  private constructor() {
    this.sshService = SshService.getInstance();
  }

  public static getInstance(): SftpService {
    if (!SftpService.instance) {
      SftpService.instance = new SftpService();
    }
    return SftpService.instance;
  }

  private sendToWindow(channel: string, ...args: any[]): void {
    const windows = BrowserWindow.getAllWindows();
    for (const win of windows) {
      if (!win.isDestroyed()) {
        win.webContents.send(channel, ...args);
      }
    }
  }

  private getSftp(sessionId: string): Promise<SFTPWrapper> {
    const existing = this.sftpInstances.get(sessionId);
    if (existing) return Promise.resolve(existing);

    const session = this.sshService.getSession(sessionId);
    if (!session || !session.client || session.status !== 'connected') {
      return Promise.reject(new Error('SSH session is not connected'));
    }

    return new Promise((resolve, reject) => {
      session.client.sftp((err, sftp) => {
        if (err) {
          return reject(err);
        }
        this.sftpInstances.set(sessionId, sftp);
        session.sftp = sftp;
        resolve(sftp);
      });
    });
  }

  public async listRemote(sessionId: string, remotePath: string): Promise<SftpEntry[]> {
    const sftp = await this.getSftp(sessionId);
    const targetPath = remotePath || '.';

    return new Promise((resolve, reject) => {
      sftp.readdir(targetPath, (err, list) => {
        if (err) return reject(err);

        const items: SftpEntry[] = list.map((item) => {
          const isDir = (item.attrs.mode & 0o40000) === 0o40000;
          const fullPath = targetPath.endsWith('/')
            ? `${targetPath}${item.filename}`
            : `${targetPath}/${item.filename}`;

          return {
            name: item.filename,
            path: fullPath,
            size: item.attrs.size || 0,
            isDirectory: isDir,
            mtime: (item.attrs.mtime || 0) * 1000,
            permissions: (item.attrs.mode & 0o777).toString(8),
            owner: item.attrs.uid,
            group: item.attrs.gid,
          };
        });

        // Sort directories first, then alphabetically
        items.sort((a, b) => {
          if (a.isDirectory && !b.isDirectory) return -1;
          if (!a.isDirectory && b.isDirectory) return 1;
          return a.name.localeCompare(b.name);
        });

        resolve(items);
      });
    });
  }

  public async mkdirRemote(sessionId: string, remotePath: string): Promise<void> {
    const sftp = await this.getSftp(sessionId);
    return new Promise((resolve, reject) => {
      sftp.mkdir(remotePath, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  }

  public async renameRemote(sessionId: string, oldPath: string, newPath: string): Promise<void> {
    const sftp = await this.getSftp(sessionId);
    return new Promise((resolve, reject) => {
      sftp.rename(oldPath, newPath, (err) => {
        if (err) return reject(err);
        resolve();
      });
    });
  }

  public async deleteRemote(sessionId: string, remotePath: string, isDirectory: boolean): Promise<void> {
    const sftp = await this.getSftp(sessionId);
    return new Promise((resolve, reject) => {
      if (isDirectory) {
        sftp.rmdir(remotePath, (err) => {
          if (err) return reject(err);
          resolve();
        });
      } else {
        sftp.unlink(remotePath, (err) => {
          if (err) return reject(err);
          resolve();
        });
      }
    });
  }

  public async upload(
    transferId: string,
    sessionId: string,
    localPath: string,
    remotePath: string
  ): Promise<void> {
    const sftp = await this.getSftp(sessionId);

    return new Promise((resolve, reject) => {
      let lastTime = Date.now();
      let lastTransferred = 0;

      sftp.fastPut(
        localPath,
        remotePath,
        {
          step: (totalTransferred, chunk, total) => {
            const now = Date.now();
            const elapsed = (now - lastTime) / 1000;
            let speed = 0;
            if (elapsed >= 0.5) {
              speed = (totalTransferred - lastTransferred) / elapsed;
              lastTime = now;
              lastTransferred = totalTransferred;
            }
            const progress = total > 0 ? Math.round((totalTransferred / total) * 100) : 0;

            this.sendToWindow('sftp:transfer-progress', {
              transferId,
              transferred: totalTransferred,
              total,
              speed,
              progress,
              status: 'transferring',
            });
          },
        },
        (err) => {
          this.activeTransfers.delete(transferId);
          if (err) {
            this.sendToWindow('sftp:transfer-progress', {
              transferId,
              status: 'failed',
              error: err.message,
            });
            return reject(err);
          }
          this.sendToWindow('sftp:transfer-progress', {
            transferId,
            status: 'completed',
            progress: 100,
          });
          resolve();
        }
      );
    });
  }

  public async download(
    transferId: string,
    sessionId: string,
    remotePath: string,
    localPath: string
  ): Promise<void> {
    const sftp = await this.getSftp(sessionId);

    return new Promise((resolve, reject) => {
      let lastTime = Date.now();
      let lastTransferred = 0;

      sftp.fastGet(
        remotePath,
        localPath,
        {
          step: (totalTransferred, chunk, total) => {
            const now = Date.now();
            const elapsed = (now - lastTime) / 1000;
            let speed = 0;
            if (elapsed >= 0.5) {
              speed = (totalTransferred - lastTransferred) / elapsed;
              lastTime = now;
              lastTransferred = totalTransferred;
            }
            const progress = total > 0 ? Math.round((totalTransferred / total) * 100) : 0;

            this.sendToWindow('sftp:transfer-progress', {
              transferId,
              transferred: totalTransferred,
              total,
              speed,
              progress,
              status: 'transferring',
            });
          },
        },
        (err) => {
          this.activeTransfers.delete(transferId);
          if (err) {
            this.sendToWindow('sftp:transfer-progress', {
              transferId,
              status: 'failed',
              error: err.message,
            });
            return reject(err);
          }
          this.sendToWindow('sftp:transfer-progress', {
            transferId,
            status: 'completed',
            progress: 100,
          });
          resolve();
        }
      );
    });
  }

  /* ---------------- Local File System Helpers ---------------- */
  public listLocal(localDirPath: string): SftpEntry[] {
    const resolved = path.resolve(localDirPath || process.cwd());
    const files = fs.readdirSync(resolved, { withFileTypes: true });

    const entries: SftpEntry[] = [];
    for (const f of files) {
      try {
        const full = path.join(resolved, f.name);
        const stat = fs.statSync(full);
        entries.push({
          name: f.name,
          path: full,
          size: stat.size,
          isDirectory: stat.isDirectory(),
          mtime: stat.mtimeMs,
          permissions: (stat.mode & 0o777).toString(8),
        });
      } catch {
        // Skip unreadable files
      }
    }

    entries.sort((a, b) => {
      if (a.isDirectory && !b.isDirectory) return -1;
      if (!a.isDirectory && b.isDirectory) return 1;
      return a.name.localeCompare(b.name);
    });

    return entries;
  }

  public mkdirLocal(dirPath: string): void {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  public deleteLocal(targetPath: string, isDirectory: boolean): void {
    if (isDirectory) {
      fs.rmdirSync(targetPath, { recursive: true });
    } else {
      fs.unlinkSync(targetPath);
    }
  }

  public renameLocal(oldPath: string, newPath: string): void {
    fs.renameSync(oldPath, newPath);
  }
}
