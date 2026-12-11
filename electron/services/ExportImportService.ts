import crypto from 'crypto';
import { DatabaseService } from './DatabaseService';

export interface EncryptedBackupEnvelope {
  app: 'NexusSSH';
  version: '1.0.0';
  format: 'encrypted';
  timestamp: string;
  kdf: {
    algorithm: string;
    iterations: number;
    salt: string;
  };
  cipher: {
    algorithm: string;
    iv: string;
    authTag: string;
  };
  payload: string;
}

export class ExportImportService {
  private static instance: ExportImportService;
  private db: DatabaseService;

  private constructor() {
    this.db = DatabaseService.getInstance();
  }

  public static getInstance(): ExportImportService {
    if (!ExportImportService.instance) {
      ExportImportService.instance = new ExportImportService();
    }
    return ExportImportService.instance;
  }

  public exportEncrypted(masterPassword: string): EncryptedBackupEnvelope {
    if (!masterPassword || masterPassword.length < 6) {
      throw new Error('Encryption password must be at least 6 characters');
    }

    const servers = this.db.getServers();
    const groups = this.db.getGroups();
    const keys = this.db.getKeys();

    // Bundle servers with their decrypted passwords
    const exportServers = servers.map((s) => {
      const password = this.db.getSecret(`server_pwd_${s.id}`);
      return {
        ...s,
        _secretPassword: password || undefined,
      };
    });

    // Bundle keys with their decrypted private keys & passphrases
    const exportKeys = keys.map((k) => {
      const privateKey = this.db.getSecret(`key_priv_${k.id}`);
      const passphrase = this.db.getSecret(`key_pass_${k.id}`);
      return {
        ...k,
        _secretPrivateKey: privateKey || undefined,
        _secretPassphrase: passphrase || undefined,
      };
    });

    const dataToEncrypt = JSON.stringify({
      servers: exportServers,
      groups,
      keys: exportKeys,
      exportedAt: new Date().toISOString(),
    });

    const salt = crypto.randomBytes(16);
    const key = crypto.pbkdf2Sync(masterPassword, salt, 100000, 32, 'sha256');
    const iv = crypto.randomBytes(12);

    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    let encrypted = cipher.update(dataToEncrypt, 'utf8', 'base64');
    encrypted += cipher.final('base64');
    const authTag = cipher.getAuthTag();

    return {
      app: 'NexusSSH',
      version: '1.0.0',
      format: 'encrypted',
      timestamp: new Date().toISOString(),
      kdf: {
        algorithm: 'PBKDF2-SHA256',
        iterations: 100000,
        salt: salt.toString('base64'),
      },
      cipher: {
        algorithm: 'AES-256-GCM',
        iv: iv.toString('base64'),
        authTag: authTag.toString('base64'),
      },
      payload: encrypted,
    };
  }

  public importEncrypted(backupEnvelope: EncryptedBackupEnvelope, masterPassword: string): {
    serversImported: number;
    groupsImported: number;
    keysImported: number;
  } {
    if (backupEnvelope.app !== 'NexusSSH' || backupEnvelope.format !== 'encrypted') {
      throw new Error('Invalid backup file format. Expected NexusSSH encrypted backup.');
    }

    const salt = Buffer.from(backupEnvelope.kdf.salt, 'base64');
    const key = crypto.pbkdf2Sync(masterPassword, salt, backupEnvelope.kdf.iterations || 100000, 32, 'sha256');
    const iv = Buffer.from(backupEnvelope.cipher.iv, 'base64');
    const authTag = Buffer.from(backupEnvelope.cipher.authTag, 'base64');

    const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = '';
    try {
      decrypted = decipher.update(backupEnvelope.payload, 'base64', 'utf8');
      decrypted += decipher.final('utf8');
    } catch (err) {
      throw new Error('Decryption failed: Incorrect password or corrupted file.');
    }

    const parsed = JSON.parse(decrypted);

    let groupsImported = 0;
    if (Array.isArray(parsed.groups)) {
      for (const group of parsed.groups) {
        this.db.saveGroup(group);
        groupsImported++;
      }
    }

    let keysImported = 0;
    if (Array.isArray(parsed.keys)) {
      for (const k of parsed.keys) {
        const privateKey = k._secretPrivateKey;
        const passphrase = k._secretPassphrase;
        delete k._secretPrivateKey;
        delete k._secretPassphrase;
        this.db.saveKey(k, privateKey, passphrase);
        keysImported++;
      }
    }

    let serversImported = 0;
    if (Array.isArray(parsed.servers)) {
      for (const s of parsed.servers) {
        const password = s._secretPassword;
        delete s._secretPassword;
        this.db.saveServer(s, password);
        serversImported++;
      }
    }

    return {
      serversImported,
      groupsImported,
      keysImported,
    };
  }
}
