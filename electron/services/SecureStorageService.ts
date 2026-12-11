import { safeStorage } from 'electron';
import crypto from 'crypto';
import os from 'os';

export class SecureStorageService {
  private static instance: SecureStorageService;
  private fallbackKey: Buffer | null = null;

  private constructor() {
    // If safeStorage is not available (rare headless or edge environments),
    // derive a fallback hardware-bound key using machine identifiers
    if (!safeStorage.isEncryptionAvailable()) {
      const hostname = os.hostname() || process.env.COMPUTERNAME || process.env.HOSTNAME || 'nexus-host';
      const username = os.userInfo().username || process.env.USERNAME || process.env.USER || 'nexus-user';
      const machineId = `${hostname}-${username}-salt-v1`;
      this.fallbackKey = crypto.createHash('sha256').update(machineId).digest();
      console.warn('Electron safeStorage is not available. Using machine-bound AES fallback.');
    }
  }

  public static getInstance(): SecureStorageService {
    if (!SecureStorageService.instance) {
      SecureStorageService.instance = new SecureStorageService();
    }
    return SecureStorageService.instance;
  }

  /**
   * Encrypts sensitive string (password, private key, passphrase)
   * Using OS-level credential store (Windows DPAPI on Windows)
   */
  public encrypt(plaintext: string): string {
    if (!plaintext) return '';
    try {
      if (safeStorage.isEncryptionAvailable()) {
        const encryptedBuffer = safeStorage.encryptString(plaintext);
        return 'dpapi:' + encryptedBuffer.toString('base64');
      } else {
        const iv = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv('aes-256-gcm', this.fallbackKey!, iv);
        let enc = cipher.update(plaintext, 'utf8', 'base64');
        enc += cipher.final('base64');
        const tag = cipher.getAuthTag();
        return 'aes:' + JSON.stringify({
          iv: iv.toString('base64'),
          tag: tag.toString('base64'),
          data: enc,
        });
      }
    } catch (err) {
      console.error('SecureStorage encryption error:', err);
      throw new Error('Failed to encrypt secret credential');
    }
  }

  /**
   * Decrypts sensitive credential back into plaintext for SSH authentication.
   * NEVER write output to logs!
   */
  public decrypt(ciphertext: string): string {
    if (!ciphertext) return '';
    try {
      if (ciphertext.startsWith('dpapi:')) {
        const base64Data = ciphertext.slice(6);
        const buffer = Buffer.from(base64Data, 'base64');
        return safeStorage.decryptString(buffer);
      } else if (ciphertext.startsWith('aes:')) {
        const parsed = JSON.parse(ciphertext.slice(4));
        const decipher = crypto.createDecipheriv(
          'aes-256-gcm',
          this.fallbackKey!,
          Buffer.from(parsed.iv, 'base64')
        );
        decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
        let dec = decipher.update(parsed.data, 'base64', 'utf8');
        dec += decipher.final('utf8');
        return dec;
      }
      return '';
    } catch (err) {
      console.error('SecureStorage decryption error');
      throw new Error('Failed to decrypt secret credential');
    }
  }
}
