import crypto from 'crypto';
import { DatabaseService } from './DatabaseService';

export class AuthService {
  private static instance: AuthService;
  private db: DatabaseService;

  private constructor() {
    this.db = DatabaseService.getInstance();
  }

  public static getInstance(): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  /* ---------------- Master Password ---------------- */
  public setMasterPassword(password: string): void {
    if (!password || password.length < 4) {
      throw new Error('Master password must be at least 4 characters');
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');

    this.db.saveSetting('app_lock_enabled', 'true');
    this.db.saveSetting('app_lock_salt', salt);
    this.db.saveSetting('app_lock_hash', hash);
  }

  public disableMasterPassword(password: string): boolean {
    if (!this.verifyMasterPassword(password)) {
      return false;
    }
    this.db.saveSetting('app_lock_enabled', 'false');
    this.db.saveSetting('app_2fa_enabled', 'false');
    this.db.saveSetting('app_lock_hash', '');
    this.db.saveSetting('app_lock_salt', '');
    this.db.deleteSecret('app_2fa_secret');
    return true;
  }

  public verifyMasterPassword(password: string): boolean {
    const settings = this.db.getSettings();
    if (settings.app_lock_enabled !== 'true') return true;

    const salt = settings.app_lock_salt;
    const expectedHash = settings.app_lock_hash;
    if (!salt || !expectedHash) return true;

    const hash = crypto.pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(expectedHash));
  }

  /* ---------------- 2FA / TOTP (Google Authenticator) ---------------- */
  private base32Encode(buffer: Buffer): string {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = 0;
    let value = 0;
    let output = '';
    for (let i = 0; i < buffer.length; i++) {
      value = (value << 8) | buffer[i];
      bits += 8;
      while (bits >= 5) {
        output += alphabet[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) {
      output += alphabet[(value << (5 - bits)) & 31];
    }
    return output;
  }

  private base32Decode(str: string): Buffer {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
    let bits = 0;
    let value = 0;
    const output: number[] = [];
    const cleanStr = str.replace(/=+$/, '').toUpperCase();
    for (let i = 0; i < cleanStr.length; i++) {
      const idx = alphabet.indexOf(cleanStr[i]);
      if (idx === -1) continue;
      value = (value << 5) | idx;
      bits += 5;
      if (bits >= 8) {
        output.push((value >>> (bits - 8)) & 255);
        bits -= 8;
      }
    }
    return Buffer.from(output);
  }

  public generate2FaSecret(): { secret: string; otpauthUrl: string } {
    const randomBytes = crypto.randomBytes(20);
    const secret = this.base32Encode(randomBytes);
    const otpauthUrl = `otpauth://totp/NexusSSH?secret=${secret}&issuer=NexusSSH`;
    return { secret, otpauthUrl };
  }

  public enable2Fa(secret: string, verificationCode: string): boolean {
    if (!this.verifyTotpCode(secret, verificationCode)) {
      return false;
    }
    // Save secret securely in DPAPI
    this.db.saveSecret('app_2fa_secret', 'totp', secret);
    this.db.saveSetting('app_2fa_enabled', 'true');
    return true;
  }

  public disable2Fa(): void {
    this.db.saveSetting('app_2fa_enabled', 'false');
    this.db.deleteSecret('app_2fa_secret');
  }

  public verifyTotpCode(secret: string, token: string): boolean {
    if (!token || token.trim().length !== 6) return false;
    try {
      const key = this.base32Decode(secret);
      const epoch = Math.floor(Date.now() / 1000 / 30);
      for (let offset = -1; offset <= 1; offset++) {
        const time = Buffer.alloc(8);
        time.writeBigInt64BE(BigInt(epoch + offset));
        const hmac = crypto.createHmac('sha1', key).update(time).digest();
        const start = hmac[hmac.length - 1] & 0x0f;
        const code = (hmac.readUInt32BE(start) & 0x7fffffff) % 1000000;
        if (code.toString().padStart(6, '0') === token.trim()) {
          return true;
        }
      }
    } catch {
      return false;
    }
    return false;
  }

  public verifyLogin2Fa(token: string): boolean {
    const settings = this.db.getSettings();
    if (settings.app_2fa_enabled !== 'true') return true;
    const secret = this.db.getSecret('app_2fa_secret');
    if (!secret) return true;
    return this.verifyTotpCode(secret, token);
  }

  public getSecurityStatus(): {
    isLockEnabled: boolean;
    is2FaEnabled: boolean;
  } {
    const settings = this.db.getSettings();
    return {
      isLockEnabled: settings.app_lock_enabled === 'true',
      is2FaEnabled: settings.app_2fa_enabled === 'true',
    };
  }
}
