import { Client, ClientChannel, SFTPWrapper } from 'ssh2';
import crypto from 'crypto';
import { BrowserWindow } from 'electron';
import { DatabaseService } from './DatabaseService';

export interface SshConnectOptions {
  sessionId: string;
  serverId?: string;
  serverName: string;
  hostname: string;
  port: number;
  username: string;
  authType: 'password' | 'key' | 'agent';
  password?: string;
  privateKey?: string;
  passphrase?: string;
  cols?: number;
  rows?: number;
  keepaliveInterval?: number;
}

export interface ActiveSession {
  id: string;
  serverId?: string;
  serverName: string;
  hostname: string;
  port: number;
  username: string;
  client: Client;
  stream?: ClientChannel;
  sftp?: SFTPWrapper;
  connectedAt: Date;
  status: 'connecting' | 'connected' | 'disconnected' | 'error';
}

export class SshService {
  private static instance: SshService;
  private sessions: Map<string, ActiveSession> = new Map();
  private pendingHostKeyVerifications: Map<string, (trust: boolean) => void> = new Map();
  private db: DatabaseService;

  private constructor() {
    this.db = DatabaseService.getInstance();
  }

  public static getInstance(): SshService {
    if (!SshService.instance) {
      SshService.instance = new SshService();
    }
    return SshService.instance;
  }

  private sendToWindow(channel: string, ...args: any[]): void {
    const windows = BrowserWindow.getAllWindows();
    for (const win of windows) {
      if (!win.isDestroyed()) {
        win.webContents.send(channel, ...args);
      }
    }
  }

  public respondHostKeyVerification(verificationId: string, trust: boolean): void {
    const resolve = this.pendingHostKeyVerifications.get(verificationId);
    if (resolve) {
      this.pendingHostKeyVerifications.delete(verificationId);
      resolve(trust);
    }
  }

  public connect(opts: SshConnectOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      const client = new Client();
      const sessionId = opts.sessionId;

      const session: ActiveSession = {
        id: sessionId,
        serverId: opts.serverId,
        serverName: opts.serverName,
        hostname: opts.hostname,
        port: opts.port,
        username: opts.username,
        client,
        connectedAt: new Date(),
        status: 'connecting',
      };
      this.sessions.set(sessionId, session);

      let isResolved = false;

      const cleanupAndReject = (err: any) => {
        if (!isResolved) {
          isResolved = true;
          session.status = 'error';
          this.sendToWindow('ssh:status', {
            sessionId,
            status: 'error',
            error: this.formatErrorMessage(err, opts.hostname, opts.port),
          });
          this.sessions.delete(sessionId);
          reject(err);
        }
      };

      client.on('ready', () => {
        session.status = 'connected';
        isResolved = true;

        this.db.addConnectionHistory({
          id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          serverId: opts.serverId,
          serverName: opts.serverName,
          hostname: opts.hostname,
          port: opts.port,
          username: opts.username,
          connectedAt: new Date().toISOString(),
        });

        // Request interactive shell with xterm-256color
        client.shell(
          {
            term: 'xterm-256color',
            cols: opts.cols || 80,
            rows: opts.rows || 24,
          },
          (err, stream) => {
            if (err) {
              console.error('Shell open error:', err);
              session.status = 'error';
              this.sendToWindow('ssh:status', {
                sessionId,
                status: 'error',
                error: 'Failed to open interactive shell channel',
              });
              return;
            }

            session.stream = stream;

            stream.on('data', (data: Buffer) => {
              this.sendToWindow('ssh:data', {
                sessionId,
                data: data.toString('utf8'),
              });
            });

            stream.on('close', () => {
              session.status = 'disconnected';
              this.sendToWindow('ssh:status', {
                sessionId,
                status: 'disconnected',
              });
              this.close(sessionId);
            });

            this.sendToWindow('ssh:status', {
              sessionId,
              status: 'connected',
            });
            resolve();
          }
        );
      });

      client.on('error', (err: any) => {
        cleanupAndReject(err);
      });

      client.on('end', () => {
        session.status = 'disconnected';
        this.sendToWindow('ssh:status', {
          sessionId,
          status: 'disconnected',
        });
      });

      client.on('close', () => {
        session.status = 'disconnected';
        this.sendToWindow('ssh:status', {
          sessionId,
          status: 'disconnected',
        });
        this.sessions.delete(sessionId);
      });

      // Prepare connection configuration
      const connectConfig: any = {
        host: opts.hostname,
        port: opts.port || 22,
        username: opts.username,
        readyTimeout: 20000,
        keepaliveInterval: (opts.keepaliveInterval || 30) * 1000,
      };

      // Authentication method
      if (opts.authType === 'password') {
        connectConfig.password = opts.password || '';
      } else if (opts.authType === 'key' && opts.privateKey) {
        connectConfig.privateKey = opts.privateKey;
        if (opts.passphrase) {
          connectConfig.passphrase = opts.passphrase;
        }
      }

      // Host key verifier
      connectConfig.hostVerifier = (key: Buffer, verify: (ok: boolean) => void) => {
        const hash = crypto.createHash('sha256').update(key).digest('base64').replace(/=+$/, '');
        const fingerprint = `SHA256:${hash}`;

        // Detect algorithm from key header
        let algorithm = 'unknown';
        try {
          const typeLen = key.readUInt32BE(0);
          algorithm = key.subarray(4, 4 + typeLen).toString('ascii');
        } catch {
          algorithm = 'ssh-key';
        }

        const existing = this.db.getHostKey(opts.hostname, opts.port);

        if (existing) {
          if (existing.fingerprint === fingerprint) {
            // Known and verified host key
            existing.lastSeenAt = new Date().toISOString();
            this.db.saveHostKey(existing);
            verify(true);
            return;
          } else {
            // WARNING: Host key changed! MITM risk!
            const verificationId = `v_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
            this.pendingHostKeyVerifications.set(verificationId, (trust: boolean) => {
              if (trust) {
                this.db.saveHostKey({
                  id: existing.id,
                  hostname: opts.hostname,
                  port: opts.port,
                  algorithm,
                  fingerprint,
                  trustedAt: new Date().toISOString(),
                  lastSeenAt: new Date().toISOString(),
                });
              }
              verify(trust);
            });

            this.sendToWindow('ssh:host-key-verify', {
              verificationId,
              sessionId,
              hostname: opts.hostname,
              port: opts.port,
              algorithm,
              fingerprint,
              isMismatch: true,
              oldFingerprint: existing.fingerprint,
            });
            return;
          }
        }

        // Unknown host key: Trust on first use prompt
        const verificationId = `v_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
        this.pendingHostKeyVerifications.set(verificationId, (trust: boolean) => {
          if (trust) {
            this.db.saveHostKey({
              id: `hk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
              hostname: opts.hostname,
              port: opts.port,
              algorithm,
              fingerprint,
              trustedAt: new Date().toISOString(),
              lastSeenAt: new Date().toISOString(),
            });
          }
          verify(trust);
        });

        this.sendToWindow('ssh:host-key-verify', {
          verificationId,
          sessionId,
          hostname: opts.hostname,
          port: opts.port,
          algorithm,
          fingerprint,
          isMismatch: false,
        });
      };

      try {
        client.connect(connectConfig);
      } catch (err) {
        cleanupAndReject(err);
      }
    });
  }

  public write(sessionId: string, data: string): void {
    const session = this.sessions.get(sessionId);
    if (session && session.stream && session.status === 'connected') {
      session.stream.write(data);
    }
  }

  public resize(sessionId: string, cols: number, rows: number): void {
    const session = this.sessions.get(sessionId);
    if (session && session.stream && session.status === 'connected') {
      try {
        session.stream.setWindow(rows, cols, 0, 0);
      } catch (err) {
        console.error('Resize error:', err);
      }
    }
  }

  public getSession(sessionId: string): ActiveSession | undefined {
    return this.sessions.get(sessionId);
  }

  public close(sessionId: string): void {
    const session = this.sessions.get(sessionId);
    if (session) {
      try {
        if (session.stream) session.stream.end();
        if (session.client) session.client.end();
      } catch (err) {
        console.error('Error closing session:', err);
      }
      this.sessions.delete(sessionId);
    }
  }

  private formatErrorMessage(err: any, hostname: string, port: number): string {
    const msg = err?.message || String(err);
    if (msg.includes('ECONNREFUSED')) {
      return `Connection refused by ${hostname}:${port}. The server is offline or SSH service is not running on port ${port}.`;
    }
    if (msg.includes('ETIMEDOUT')) {
      return `Connection to ${hostname}:${port} timed out. Check firewall settings or network connectivity.`;
    }
    if (msg.includes('ENOTFOUND')) {
      return `Could not resolve hostname "${hostname}". Please verify DNS and host address.`;
    }
    if (msg.includes('All configured authentication methods failed')) {
      return `Authentication failed for user on ${hostname}:${port}. Please check username, password, or SSH key.`;
    }
    return `Connection error: ${msg}`;
  }
}
