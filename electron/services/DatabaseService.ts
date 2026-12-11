import fs from 'fs';
import path from 'path';
import initSqlJs, { Database } from 'sql.js';
import { app } from 'electron';
import { SecureStorageService } from './SecureStorageService';

export class DatabaseService {
  private static instance: DatabaseService;
  private db: Database | null = null;
  private dbFilePath: string = '';
  private secureStorage: SecureStorageService;

  private constructor() {
    this.secureStorage = SecureStorageService.getInstance();
  }

  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  public async init(): Promise<void> {
    const userDataPath = app ? app.getPath('userData') : path.join(process.cwd(), 'data');
    if (!fs.existsSync(userDataPath)) {
      fs.mkdirSync(userDataPath, { recursive: true });
    }
    this.dbFilePath = path.join(userDataPath, 'nexusssh.db');

    // Locate the WebAssembly binary for SQLite
    let wasmBinary: Buffer | undefined;
    const candidatePaths = [
      path.join(__dirname, 'sql-wasm.wasm'),
      path.join(__dirname, '..', 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
      path.join(process.cwd(), 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm'),
    ];

    for (const p of candidatePaths) {
      if (fs.existsSync(p)) {
        wasmBinary = fs.readFileSync(p);
        break;
      }
    }

    const SQL = await initSqlJs({
      wasmBinary,
    });

    if (fs.existsSync(this.dbFilePath)) {
      const fileBuffer = fs.readFileSync(this.dbFilePath);
      this.db = new SQL.Database(fileBuffer);
    } else {
      this.db = new SQL.Database();
    }

    this.createTables();
    this.persist();
  }

  private persist(): void {
    if (!this.db || !this.dbFilePath) return;
    try {
      const data = this.db.export();
      const buffer = Buffer.from(data);
      fs.writeFileSync(this.dbFilePath, buffer);
    } catch (err) {
      console.error('Failed to persist database:', err);
    }
  }

  private createTables(): void {
    if (!this.db) return;
    this.db.run(`
      CREATE TABLE IF NOT EXISTS servers (
        id TEXT PRIMARY KEY,
        encrypted_profile TEXT,
        name TEXT NOT NULL,
        hostname TEXT NOT NULL,
        port INTEGER NOT NULL DEFAULT 22,
        username TEXT NOT NULL,
        auth_type TEXT NOT NULL,
        key_id TEXT,
        group_id TEXT,
        tags TEXT,
        color TEXT,
        icon TEXT,
        notes TEXT,
        favorite INTEGER DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS groups (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        color TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS ssh_keys (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        public_key TEXT NOT NULL,
        has_passphrase INTEGER DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS credentials (
        id TEXT PRIMARY KEY,
        type TEXT NOT NULL,
        encrypted_value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS host_keys (
        id TEXT PRIMARY KEY,
        hostname TEXT NOT NULL,
        port INTEGER NOT NULL,
        algorithm TEXT NOT NULL,
        fingerprint TEXT NOT NULL,
        trusted_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS connection_history (
        id TEXT PRIMARY KEY,
        server_id TEXT,
        server_name TEXT NOT NULL,
        hostname TEXT NOT NULL,
        port INTEGER NOT NULL,
        username TEXT NOT NULL,
        connected_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `);

    try {
      this.db.run('ALTER TABLE servers ADD COLUMN encrypted_profile TEXT;');
    } catch {
      // Column already exists in schema
    }
  }

  /* ---------------- Server Profiles (Encrypted at Rest) ---------------- */
  public getServers(): any[] {
    if (!this.db) return [];
    const stmt = this.db.prepare('SELECT * FROM servers ORDER BY name ASC');
    const servers: any[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      if (row.encrypted_profile) {
        try {
          const decryptedJson = this.secureStorage.decrypt(row.encrypted_profile as string);
          if (decryptedJson) {
            const parsed = JSON.parse(decryptedJson);
            servers.push(parsed);
            continue;
          }
        } catch (err) {
          console.error('Failed to decrypt server profile for row id:', row.id);
          // If unauthorized or copied to another machine, DPAPI will fail here
          continue;
        }
      }

      // Legacy fallback (for pre-encryption profiles)
      servers.push({
        id: row.id,
        name: row.name,
        hostname: row.hostname,
        port: row.port,
        username: row.username,
        authType: row.auth_type,
        keyId: row.key_id || undefined,
        groupId: row.group_id || undefined,
        tags: row.tags ? JSON.parse(row.tags as string) : [],
        color: row.color || undefined,
        icon: row.icon || undefined,
        notes: row.notes || undefined,
        favorite: row.favorite === 1,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      });
    }
    stmt.free();
    return servers;
  }

  public getServer(id: string): any | null {
    if (!this.db) return null;
    const stmt = this.db.prepare('SELECT * FROM servers WHERE id = ?');
    stmt.bind([id]);
    let server: any = null;
    if (stmt.step()) {
      const row = stmt.getAsObject();
      if (row.encrypted_profile) {
        try {
          const decryptedJson = this.secureStorage.decrypt(row.encrypted_profile as string);
          if (decryptedJson) {
            server = JSON.parse(decryptedJson);
          }
        } catch (err) {
          console.error('Failed to decrypt server profile for id:', id);
        }
      }

      if (!server) {
        server = {
          id: row.id,
          name: row.name,
          hostname: row.hostname,
          port: row.port,
          username: row.username,
          authType: row.auth_type,
          keyId: row.key_id || undefined,
          groupId: row.group_id || undefined,
          tags: row.tags ? JSON.parse(row.tags as string) : [],
          color: row.color || undefined,
          icon: row.icon || undefined,
          notes: row.notes || undefined,
          favorite: row.favorite === 1,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
        };
      }
    }
    stmt.free();
    return server;
  }

  public saveServer(server: any, passwordCredential?: string): void {
    if (!this.db) return;
    const now = new Date().toISOString();
    const existing = this.getServer(server.id);

    const fullProfile = {
      id: server.id,
      name: server.name,
      hostname: server.hostname,
      port: server.port,
      username: server.username,
      authType: server.authType,
      keyId: server.keyId || null,
      groupId: server.groupId || null,
      tags: server.tags || [],
      color: server.color || null,
      icon: server.icon || null,
      notes: server.notes || null,
      favorite: !!server.favorite,
      createdAt: server.createdAt || (existing ? existing.createdAt : now),
      updatedAt: now,
    };

    // Encrypt the full profile JSON via Windows DPAPI hardware-bound storage
    const encryptedProfile = this.secureStorage.encrypt(JSON.stringify(fullProfile));

    // Plaintext columns are obfuscated to protect server IP/host/user/notes if copied
    const maskedPlaceholder = '[PROTECTED]';
    const fav = server.favorite ? 1 : 0;

    if (existing) {
      this.db.run(
        `UPDATE servers SET 
          encrypted_profile = ?, name = ?, hostname = ?, port = ?, username = ?, auth_type = ?, key_id = ?, group_id = ?, 
          tags = ?, color = ?, icon = ?, notes = ?, favorite = ?, updated_at = ?
         WHERE id = ?`,
        [
          encryptedProfile,
          server.name,
          maskedPlaceholder,
          server.port || 22,
          maskedPlaceholder,
          server.authType,
          server.keyId || null,
          server.groupId || null,
          '[]',
          server.color || null,
          server.icon || null,
          maskedPlaceholder,
          fav,
          now,
          server.id,
        ]
      );
    } else {
      this.db.run(
        `INSERT INTO servers (id, encrypted_profile, name, hostname, port, username, auth_type, key_id, group_id, tags, color, icon, notes, favorite, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          server.id,
          encryptedProfile,
          server.name,
          maskedPlaceholder,
          server.port || 22,
          maskedPlaceholder,
          server.authType,
          server.keyId || null,
          server.groupId || null,
          '[]',
          server.color || null,
          server.icon || null,
          maskedPlaceholder,
          fav,
          fullProfile.createdAt,
          now,
        ]
      );
    }

    if (passwordCredential !== undefined) {
      if (passwordCredential) {
        this.saveSecret(`server_pwd_${server.id}`, 'server_password', passwordCredential);
      } else {
        this.deleteSecret(`server_pwd_${server.id}`);
      }
    }

    this.persist();
  }

  public deleteServer(id: string): void {
    if (!this.db) return;
    this.db.run('DELETE FROM servers WHERE id = ?', [id]);
    this.deleteSecret(`server_pwd_${id}`);
    this.persist();
  }

  /* ---------------- Groups ---------------- */
  public getGroups(): any[] {
    if (!this.db) return [];
    const stmt = this.db.prepare('SELECT * FROM groups ORDER BY name ASC');
    const groups: any[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      groups.push({
        id: row.id,
        name: row.name,
        color: row.color || undefined,
        createdAt: row.created_at,
      });
    }
    stmt.free();
    return groups;
  }

  public saveGroup(group: any): void {
    if (!this.db) return;
    const now = new Date().toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO groups (id, name, color, created_at)
       VALUES (?, ?, ?, ?)`,
      [group.id, group.name, group.color || null, group.createdAt || now]
    );
    this.persist();
  }

  public deleteGroup(id: string): void {
    if (!this.db) return;
    this.db.run('DELETE FROM groups WHERE id = ?', [id]);
    this.db.run('UPDATE servers SET group_id = NULL WHERE group_id = ?', [id]);
    this.persist();
  }

  /* ---------------- SSH Keys ---------------- */
  public getKeys(): any[] {
    if (!this.db) return [];
    const stmt = this.db.prepare('SELECT * FROM ssh_keys ORDER BY name ASC');
    const keys: any[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      keys.push({
        id: row.id,
        name: row.name,
        type: row.type,
        publicKey: row.public_key,
        hasPassphrase: row.has_passphrase === 1,
        createdAt: row.created_at,
      });
    }
    stmt.free();
    return keys;
  }

  public getKey(id: string): any | null {
    if (!this.db) return null;
    const stmt = this.db.prepare('SELECT * FROM ssh_keys WHERE id = ?');
    stmt.bind([id]);
    let key: any = null;
    if (stmt.step()) {
      const row = stmt.getAsObject();
      key = {
        id: row.id,
        name: row.name,
        type: row.type,
        publicKey: row.public_key,
        hasPassphrase: row.has_passphrase === 1,
        createdAt: row.created_at,
      };
    }
    stmt.free();
    return key;
  }

  public saveKey(key: any, privateKeyText?: string, passphrase?: string): void {
    if (!this.db) return;
    const now = new Date().toISOString();
    this.db.run(
      `INSERT OR REPLACE INTO ssh_keys (id, name, type, public_key, has_passphrase, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        key.id,
        key.name,
        key.type,
        key.publicKey,
        key.hasPassphrase ? 1 : 0,
        key.createdAt || now,
      ]
    );

    if (privateKeyText !== undefined) {
      this.saveSecret(`key_priv_${key.id}`, 'ssh_private_key', privateKeyText);
    }
    if (passphrase !== undefined) {
      if (passphrase) {
        this.saveSecret(`key_pass_${key.id}`, 'ssh_key_passphrase', passphrase);
      } else {
        this.deleteSecret(`key_pass_${key.id}`);
      }
    }

    this.persist();
  }

  public deleteKey(id: string): void {
    if (!this.db) return;
    this.db.run('DELETE FROM ssh_keys WHERE id = ?', [id]);
    this.db.run('UPDATE servers SET key_id = NULL WHERE key_id = ?', [id]);
    this.deleteSecret(`key_priv_${id}`);
    this.deleteSecret(`key_pass_${id}`);
    this.persist();
  }

  /* ---------------- Host Keys ---------------- */
  public getHostKeys(): any[] {
    if (!this.db) return [];
    const stmt = this.db.prepare('SELECT * FROM host_keys ORDER BY hostname ASC');
    const items: any[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      items.push({
        id: row.id,
        hostname: row.hostname,
        port: row.port,
        algorithm: row.algorithm,
        fingerprint: row.fingerprint,
        trustedAt: row.trusted_at,
        lastSeenAt: row.last_seen_at,
      });
    }
    stmt.free();
    return items;
  }

  public getHostKey(hostname: string, port: number): any | null {
    if (!this.db) return null;
    const stmt = this.db.prepare('SELECT * FROM host_keys WHERE hostname = ? AND port = ?');
    stmt.bind([hostname, port]);
    let result: any = null;
    if (stmt.step()) {
      const row = stmt.getAsObject();
      result = {
        id: row.id,
        hostname: row.hostname,
        port: row.port,
        algorithm: row.algorithm,
        fingerprint: row.fingerprint,
        trustedAt: row.trusted_at,
        lastSeenAt: row.last_seen_at,
      };
    }
    stmt.free();
    return result;
  }

  public saveHostKey(hostKey: any): void {
    if (!this.db) return;
    this.db.run(
      `INSERT OR REPLACE INTO host_keys (id, hostname, port, algorithm, fingerprint, trusted_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        hostKey.id,
        hostKey.hostname,
        hostKey.port,
        hostKey.algorithm,
        hostKey.fingerprint,
        hostKey.trustedAt,
        hostKey.lastSeenAt,
      ]
    );
    this.persist();
  }

  /* ---------------- Connection History ---------------- */
  public getConnectionHistory(): any[] {
    if (!this.db) return [];
    const stmt = this.db.prepare('SELECT * FROM connection_history ORDER BY connected_at DESC LIMIT 50');
    const items: any[] = [];
    while (stmt.step()) {
      const row = stmt.getAsObject();
      items.push({
        id: row.id,
        serverId: row.server_id || undefined,
        serverName: row.server_name,
        hostname: row.hostname,
        port: row.port,
        username: row.username,
        connectedAt: row.connected_at,
      });
    }
    stmt.free();
    return items;
  }

  public addConnectionHistory(item: any): void {
    if (!this.db) return;
    this.db.run(
      `INSERT INTO connection_history (id, server_id, server_name, hostname, port, username, connected_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        item.id,
        item.serverId || null,
        item.serverName,
        item.hostname,
        item.port,
        item.username,
        item.connectedAt,
      ]
    );
    this.persist();
  }

  public clearConnectionHistory(): void {
    if (!this.db) return;
    this.db.run('DELETE FROM connection_history');
    this.persist();
  }

  /* ---------------- Settings ---------------- */
  public getSettings(): Record<string, string> {
    if (!this.db) return {};
    const stmt = this.db.prepare('SELECT key, value FROM settings');
    const map: Record<string, string> = {};
    while (stmt.step()) {
      const row = stmt.getAsObject();
      map[row.key as string] = row.value as string;
    }
    stmt.free();
    return map;
  }

  public saveSetting(key: string, value: string): void {
    if (!this.db) return;
    this.db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value]);
    this.persist();
  }

  /* ---------------- Secrets (Encrypted via OS DPAPI) ---------------- */
  public saveSecret(id: string, type: string, plaintext: string): void {
    if (!this.db) return;
    const encrypted = this.secureStorage.encrypt(plaintext);
    const now = new Date().toISOString();
    this.db.run(
      'INSERT OR REPLACE INTO credentials (id, type, encrypted_value, updated_at) VALUES (?, ?, ?, ?)',
      [id, type, encrypted, now]
    );
    this.persist();
  }

  public getSecret(id: string): string | null {
    if (!this.db) return null;
    const stmt = this.db.prepare('SELECT encrypted_value FROM credentials WHERE id = ?');
    stmt.bind([id]);
    let result: string | null = null;
    if (stmt.step()) {
      const row = stmt.getAsObject();
      if (row.encrypted_value) {
        result = this.secureStorage.decrypt(row.encrypted_value as string);
      }
    }
    stmt.free();
    return result;
  }

  public deleteSecret(id: string): void {
    if (!this.db) return;
    this.db.run('DELETE FROM credentials WHERE id = ?', [id]);
    this.persist();
  }
}
