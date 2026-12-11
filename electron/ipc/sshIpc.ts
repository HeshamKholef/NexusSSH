import { ipcMain } from 'electron';
import { SshService } from '../services/SshService';
import { DatabaseService } from '../services/DatabaseService';

export function registerSshIpc(): void {
  const ssh = SshService.getInstance();
  const db = DatabaseService.getInstance();

  ipcMain.handle('ssh:connect', async (_, opts: {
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
  }) => {
    let finalPassword = opts.password;
    let finalPrivateKey = opts.privateKey;
    let finalPassphrase = opts.passphrase;

    if (opts.serverId) {
      const server = db.getServer(opts.serverId);
      if (server) {
        if (server.authType === 'password') {
          const secretPwd = db.getSecret(`server_pwd_${server.id}`);
          if (secretPwd) finalPassword = secretPwd;
        } else if (server.authType === 'key' && server.keyId) {
          const secretKey = db.getSecret(`key_priv_${server.keyId}`);
          const secretPass = db.getSecret(`key_pass_${server.keyId}`);
          if (secretKey) finalPrivateKey = secretKey;
          if (secretPass) finalPassphrase = secretPass;
        }
      }
    } else if (opts.keyId) {
      const secretKey = db.getSecret(`key_priv_${opts.keyId}`);
      const secretPass = db.getSecret(`key_pass_${opts.keyId}`);
      if (secretKey) finalPrivateKey = secretKey;
      if (secretPass) finalPassphrase = secretPass;
    }

    // Connect asynchronously
    ssh.connect({
      sessionId: opts.sessionId,
      serverId: opts.serverId,
      serverName: opts.serverName || opts.hostname,
      hostname: opts.hostname,
      port: opts.port || 22,
      username: opts.username,
      authType: opts.authType,
      password: finalPassword,
      privateKey: finalPrivateKey,
      passphrase: finalPassphrase,
      cols: opts.cols || 80,
      rows: opts.rows || 24,
    }).catch((err) => {
      console.error('SSH Connection failed:', err.message);
    });

    return true;
  });

  ipcMain.on('ssh:write', (_, { sessionId, data }: { sessionId: string; data: string }) => {
    ssh.write(sessionId, data);
  });

  ipcMain.on('ssh:resize', (_, { sessionId, cols, rows }: { sessionId: string; cols: number; rows: number }) => {
    ssh.resize(sessionId, cols, rows);
  });

  ipcMain.handle('ssh:disconnect', async (_, sessionId: string) => {
    ssh.close(sessionId);
    return true;
  });

  ipcMain.on('ssh:host-key-response', (_, { verificationId, trust }: { verificationId: string; trust: boolean }) => {
    ssh.respondHostKeyVerification(verificationId, trust);
  });
}
