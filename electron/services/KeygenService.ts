import crypto from 'crypto';
import ssh2 from 'ssh2';

export interface GeneratedKeyResult {
  publicKey: string;
  privateKey: string;
  fingerprint: string;
}

export class KeygenService {
  private static instance: KeygenService;

  public static getInstance(): KeygenService {
    if (!KeygenService.instance) {
      KeygenService.instance = new KeygenService();
    }
    return KeygenService.instance;
  }

  private writeString(str: string): Buffer {
    const b = Buffer.from(str);
    const len = Buffer.alloc(4);
    len.writeUInt32BE(b.length);
    return Buffer.concat([len, b]);
  }

  private writeMpint(buf: Buffer): Buffer {
    let b = buf;
    if (b[0] & 0x80) {
      b = Buffer.concat([Buffer.from([0x00]), b]);
    }
    const len = Buffer.alloc(4);
    len.writeUInt32BE(b.length);
    return Buffer.concat([len, b]);
  }

  public generateEd25519(comment: string = 'nexusssh-key', passphrase?: string): GeneratedKeyResult {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');

    // Build OpenSSH wire format
    const der = publicKey.export({ type: 'spki', format: 'der' });
    const rawPub = der.subarray(der.length - 32);

    const wire = Buffer.concat([
      this.writeString('ssh-ed25519'),
      this.writeString(rawPub.toString('binary')),
    ]);
    const opensshPub = `ssh-ed25519 ${wire.toString('base64')} ${comment}`;

    // SHA256 Fingerprint
    const hash = crypto.createHash('sha256').update(wire).digest('base64').replace(/=+$/, '');
    const fingerprint = `SHA256:${hash}`;

    let privPem: string;
    if (passphrase) {
      privPem = privateKey.export({
        type: 'pkcs8',
        format: 'pem',
        cipher: 'aes-256-cbc',
        passphrase,
      }) as string;
    } else {
      privPem = privateKey.export({
        type: 'pkcs8',
        format: 'pem',
      }) as string;
    }

    return {
      publicKey: opensshPub,
      privateKey: privPem,
      fingerprint,
    };
  }

  public generateRsa(bits: number = 2048, comment: string = 'nexusssh-key', passphrase?: string): GeneratedKeyResult {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: bits,
    });

    const jwk = publicKey.export({ format: 'jwk' });
    const e = Buffer.from(jwk.e!, 'base64url');
    const n = Buffer.from(jwk.n!, 'base64url');

    const wire = Buffer.concat([
      this.writeString('ssh-rsa'),
      this.writeMpint(e),
      this.writeMpint(n),
    ]);
    const opensshPub = `ssh-rsa ${wire.toString('base64')} ${comment}`;

    const hash = crypto.createHash('sha256').update(wire).digest('base64').replace(/=+$/, '');
    const fingerprint = `SHA256:${hash}`;

    let privPem: string;
    if (passphrase) {
      privPem = privateKey.export({
        type: 'pkcs1',
        format: 'pem',
        cipher: 'aes-256-cbc',
        passphrase,
      }) as string;
    } else {
      privPem = privateKey.export({
        type: 'pkcs1',
        format: 'pem',
      }) as string;
    }

    return {
      publicKey: opensshPub,
      privateKey: privPem,
      fingerprint,
    };
  }

  /**
   * Normalizes private key text, automatically correcting missing start/end headers,
   * extra whitespace, Windows CRLF line endings, etc.
   */
  public normalizeKeyText(rawText: string): string {
    let text = (rawText || '').trim().replace(/\r\n/g, '\n');

    // Case 1: Missing BEGIN line but has END line
    if (!text.includes('BEGIN') && text.includes('END OPENSSH PRIVATE KEY')) {
      text = '-----BEGIN OPENSSH PRIVATE KEY-----\n' + text;
    } else if (!text.includes('BEGIN') && text.includes('END RSA PRIVATE KEY')) {
      text = '-----BEGIN RSA PRIVATE KEY-----\n' + text;
    } else if (!text.includes('BEGIN') && text.includes('END PRIVATE KEY')) {
      text = '-----BEGIN PRIVATE KEY-----\n' + text;
    } else if (!text.includes('BEGIN') && text.includes('END EC PRIVATE KEY')) {
      text = '-----BEGIN EC PRIVATE KEY-----\n' + text;
    }

    // Case 2: Missing END line but has BEGIN line
    if (text.includes('BEGIN OPENSSH PRIVATE KEY') && !text.includes('END')) {
      text = text + '\n-----END OPENSSH PRIVATE KEY-----';
    } else if (text.includes('BEGIN RSA PRIVATE KEY') && !text.includes('END')) {
      text = text + '\n-----END RSA PRIVATE KEY-----';
    } else if (text.includes('BEGIN PRIVATE KEY') && !text.includes('END')) {
      text = text + '\n-----END PRIVATE KEY-----';
    }

    // Case 3: Raw base64 pasted without headers
    if (!text.startsWith('-----BEGIN') && !text.startsWith('PuTTY-User-Key-File')) {
      // Default wrap as OpenSSH private key
      text = '-----BEGIN OPENSSH PRIVATE KEY-----\n' + text + '\n-----END OPENSSH PRIVATE KEY-----';
    }

    return text;
  }

  /**
   * Validates and parses any SSH private key (OpenSSH, PuTTY, PKCS#1, PKCS#8).
   * Generates public key wire format if available.
   */
  public parseKey(
    privateKeyText: string,
    passphrase?: string
  ): { valid: boolean; type?: string; normalizedKey?: string; publicKey?: string; error?: string } {
    if (!privateKeyText || !privateKeyText.trim()) {
      return { valid: false, error: 'Private key content cannot be empty' };
    }

    const normalized = this.normalizeKeyText(privateKeyText);

    // 1. Try with ssh2.utils.parseKey (supports OpenSSH, PuTTY, RSA, Ed25519)
    try {
      const res = (ssh2.utils as any).parseKey(normalized, passphrase || undefined);
      if (res && !(res instanceof Error)) {
        let pubStr = '';
        if (res.public) {
          pubStr = `${res.type} ${res.public.toString('base64')} imported-key`;
        }
        return {
          valid: true,
          type: res.type || 'ssh-key',
          normalizedKey: normalized,
          publicKey: pubStr,
        };
      } else if (res instanceof Error) {
        // If error specifically mentions passphrase
        if (res.message && res.message.toLowerCase().includes('passphrase')) {
          return {
            valid: false,
            error: 'This key is encrypted with a passphrase. Please enter the correct passphrase.',
          };
        }
      }
    } catch (e: any) {
      // Continue to fallback
    }

    // 2. Try Node native crypto parser
    try {
      const keyObj = crypto.createPrivateKey({
        key: normalized,
        passphrase: passphrase || undefined,
      });
      return {
        valid: true,
        type: keyObj.asymmetricKeyType || 'ssh-key',
        normalizedKey: normalized,
      };
    } catch (err: any) {
      const errMsg = err?.message || 'Invalid private key format';
      if (errMsg.includes('bad decrypt') || errMsg.includes('passphrase') || errMsg.includes('mac failed')) {
        return {
          valid: false,
          error: 'Incorrect passphrase for this encrypted private key.',
        };
      }
      return {
        valid: false,
        error: `Could not parse private key: ${errMsg}. Please ensure the full key including BEGIN/END lines is provided.`,
      };
    }
  }
}
