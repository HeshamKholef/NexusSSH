// NexusSSH — SQLite persistence (Tauri equivalent of Electron's
// DatabaseService.ts, which used sql.js/WASM).
//
// Same tables and columns as Electron, same file (`nexusssh.db`, plain
// SQLite — rusqlite opens Electron's file directly). Same behaviour:
//  - Server profiles are stored whole, encrypted, in `encrypted_profile`
///   (`aes:` blob via SecureStorage); the plaintext columns keep the real
//   name/port/auth-type/key/group/color/icon/favorite, while
//   hostname/username/notes/tags are masked with `[PROTECTED]` / `[]`
//   (Electron parity — a copied DB must not leak hosts or users).
//  - Passwords, private keys and passphrases live ONLY in the
//   `credentials` table as encrypted blobs, never plaintext.
//  - One deliberate fix vs Electron: deleting a group/key also clears the
//   group_id/key_id inside the *encrypted* profiles, not just the plaintext
//   column (Electron left the encrypted copy stale, so the link silently
//   reappeared on next read).
//  - One deliberate deviation vs Electron: a server whose encrypted
//   profile cannot be decrypted (e.g. a legacy `dpapi:` blob from the
//   Electron build) is returned from its legacy plaintext columns
//   (hostname shows as `[PROTECTED]`) instead of being silently dropped
//   from the list, so the user can see it and re-enter the host.

use crate::commands::{ConnectionHistoryItem, Server, ServerGroup, SshKey};
use crate::secure::SecureStorage;
use chrono::{SecondsFormat, Utc};
use rand::{RngExt, distr::Alphanumeric};
use rusqlite::{Connection, params};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::Path;

pub const MASKED: &str = "[PROTECTED]";

pub fn now_iso() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
}

pub fn new_id(prefix: &str) -> String {
    let rand: String = rand::rng()
        .sample_iter(&Alphanumeric)
        .take(5)
        .map(char::from)
        .collect::<String>()
        .to_lowercase();
    format!("{}_{}_{}", prefix, Utc::now().timestamp_millis(), rand)
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HostKeyRow {
    pub id: String,
    pub hostname: String,
    pub port: u16,
    pub algorithm: String,
    pub fingerprint: String,
    pub trusted_at: String,
    pub last_seen_at: String,
}

pub struct Db {
    conn: Connection,
    secure: SecureStorage,
}

impl Db {
    pub fn open(path: &Path, secure: SecureStorage) -> Result<Self, String> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
        }
        let conn = Connection::open(path).map_err(|e| e.to_string())?;
        let db = Self { conn, secure };
        db.create_tables()?;
        Ok(db)
    }

    /// In-memory DB for tests (uses an explicit master key, no keyring).
    #[cfg(test)]
    pub fn open_memory_for_test() -> Self {
        let conn = Connection::open_in_memory().expect("in-memory db");
        let db = Self {
            conn,
            secure: SecureStorage::with_key([3u8; 32]),
        };
        db.create_tables().expect("create tables");
        db
    }

    fn create_tables(&self) -> Result<(), String> {
        self.conn
            .execute_batch(
                "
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
      ",
            )
            .map_err(|e| e.to_string())
    }

    // -- helpers ----------------------------------------------------------

    fn legacy_server_from_row(&self, row: &rusqlite::Row) -> Result<Server, rusqlite::Error> {
        let tags_json: String = row.get("tags")?;
        let tags: Vec<String> = serde_json::from_str(&tags_json).unwrap_or_default();
        Ok(Server {
            id: row.get("id")?,
            name: row.get("name")?,
            hostname: row.get("hostname")?,
            port: row.get::<_, i64>("port")? as u16,
            username: row.get("username")?,
            auth_type: row.get("auth_type")?,
            key_id: row.get("key_id")?,
            group_id: row.get("group_id")?,
            tags,
            color: row.get("color")?,
            icon: row.get("icon")?,
            notes: row.get("notes")?,
            favorite: row.get::<_, i64>("favorite")? == 1,
            created_at: row.get("created_at")?,
            updated_at: row.get("updated_at")?,
        })
    }

    fn server_from_row(&self, row: &rusqlite::Row) -> Result<Server, rusqlite::Error> {
        let encrypted: Option<String> = row.get("encrypted_profile")?;
        if let Some(blob) = encrypted.filter(|b| !b.is_empty()) {
            if let Some(json) = self.secure.decrypt(&blob) {
                if let Ok(server) = serde_json::from_str::<Server>(&json) {
                    return Ok(server);
                }
            }
            // Undecryptable profile (e.g. legacy dpapi: blob): fall through
            // to the legacy plaintext columns (hostname is [PROTECTED]).
        }
        self.legacy_server_from_row(row)
    }

    /// Re-encrypt and store a server's full profile JSON.
    fn store_encrypted_profile(&self, id: &str, server: &Server) -> Result<(), String> {
        let json = serde_json::to_string(server).map_err(|e| e.to_string())?;
        let blob = self.secure.encrypt(&json);
        self.conn
            .execute(
                "UPDATE servers SET encrypted_profile = ? WHERE id = ?",
                params![blob, id],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    // -- servers ----------------------------------------------------------

    pub fn get_servers(&self) -> Result<Vec<Server>, String> {
        let mut stmt = self
            .conn
            .prepare("SELECT * FROM servers ORDER BY name ASC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| self.server_from_row(row))
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn get_server(&self, id: &str) -> Result<Option<Server>, String> {
        let mut stmt = self
            .conn
            .prepare("SELECT * FROM servers WHERE id = ?")
            .map_err(|e| e.to_string())?;
        let mut rows = stmt.query_map(params![id], |row| self.server_from_row(row));
        match rows.as_mut() {
            Ok(iter) => match iter.next() {
                Some(r) => Ok(Some(r.map_err(|e| e.to_string())?)),
                None => Ok(None),
            },
            Err(e) => Err(e.to_string()),
        }
    }

    pub fn save_server(
        &self,
        server: &Server,
        password_credential: Option<Option<String>>,
    ) -> Result<(), String> {
        let now = now_iso();
        let existing = self.get_server(&server.id).ok().flatten();
        let full = Server {
            created_at: if server.created_at.is_empty() {
                existing
                    .as_ref()
                    .map(|e| e.created_at.clone())
                    .unwrap_or_else(|| now.clone())
            } else {
                server.created_at.clone()
            },
            updated_at: now.clone(),
            ..server.clone()
        };
        let encrypted = self.secure.encrypt(
            &serde_json::to_string(&full).map_err(|e| e.to_string())?,
        );
        let fav: i64 = if server.favorite { 1 } else { 0 };
        let port = if server.port == 0 { 22 } else { server.port };
        if existing.is_some() {
            self.conn.execute(
                "UPDATE servers SET encrypted_profile = ?, name = ?, hostname = ?, port = ?, \
                 username = ?, auth_type = ?, key_id = ?, group_id = ?, tags = ?, color = ?, \
                 icon = ?, notes = ?, favorite = ?, updated_at = ? WHERE id = ?",
                params![
                    encrypted,
                    server.name,
                    MASKED,
                    port,
                    MASKED,
                    server.auth_type,
                    server.key_id,
                    server.group_id,
                    "[]",
                    server.color,
                    server.icon,
                    MASKED,
                    fav,
                    now,
                    server.id,
                ],
            )
        } else {
            self.conn.execute(
                "INSERT INTO servers (id, encrypted_profile, name, hostname, port, username, \
                 auth_type, key_id, group_id, tags, color, icon, notes, favorite, created_at, updated_at) \
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                params![
                    server.id,
                    encrypted,
                    server.name,
                    MASKED,
                    port,
                    MASKED,
                    server.auth_type,
                    server.key_id,
                    server.group_id,
                    "[]",
                    server.color,
                    server.icon,
                    MASKED,
                    fav,
                    full.created_at,
                    now,
                ],
            )
        }
        .map_err(|e| e.to_string())?;

        if let Some(cred) = password_credential {
            match cred {
                Some(pw) if !pw.is_empty() => {
                    self.save_secret(&format!("server_pwd_{}", server.id), "server_password", &pw)?
                }
                _ => self.delete_secret(&format!("server_pwd_{}", server.id))?,
            }
        }
        Ok(())
    }

    pub fn delete_server(&self, id: &str) -> Result<(), String> {
        self.conn
            .execute("DELETE FROM servers WHERE id = ?", params![id])
            .map_err(|e| e.to_string())?;
        self.delete_secret(&format!("server_pwd_{id}"))?;
        Ok(())
    }

    // -- groups -----------------------------------------------------------

    pub fn get_groups(&self) -> Result<Vec<ServerGroup>, String> {
        let mut stmt = self
            .conn
            .prepare("SELECT * FROM groups ORDER BY name ASC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(ServerGroup {
                    id: row.get("id")?,
                    name: row.get("name")?,
                    color: row.get("color")?,
                    created_at: row.get("created_at")?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_group(&self, group: &ServerGroup) -> Result<(), String> {
        let created = if group.created_at.is_empty() {
            now_iso()
        } else {
            group.created_at.clone()
        };
        self.conn
            .execute(
                "INSERT OR REPLACE INTO groups (id, name, color, created_at) VALUES (?, ?, ?, ?)",
                params![group.id, group.name, group.color, created],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn delete_group(&self, id: &str) -> Result<(), String> {
        // Clear the link inside encrypted profiles too (see module docs).
        for mut server in self.get_servers()? {
            if server.group_id.as_deref() == Some(id) {
                server.group_id = None;
                server.updated_at = now_iso();
                self.store_encrypted_profile(&server.id, &server)?;
            }
        }
        self.conn
            .execute("DELETE FROM groups WHERE id = ?", params![id])
            .map_err(|e| e.to_string())?;
        self.conn
            .execute(
                "UPDATE servers SET group_id = NULL WHERE group_id = ?",
                params![id],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    // -- SSH keys ---------------------------------------------------------

    pub fn get_keys(&self) -> Result<Vec<SshKey>, String> {
        let mut stmt = self
            .conn
            .prepare("SELECT * FROM ssh_keys ORDER BY name ASC")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(SshKey {
                    id: row.get("id")?,
                    name: row.get("name")?,
                    key_type: row.get("type")?,
                    public_key: row.get("public_key")?,
                    has_passphrase: row.get::<_, i64>("has_passphrase")? == 1,
                    created_at: row.get("created_at")?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn save_key(
        &self,
        key: &SshKey,
        private_key_text: Option<Option<String>>,
        passphrase: Option<Option<String>>,
    ) -> Result<(), String> {
        let created = if key.created_at.is_empty() {
            now_iso()
        } else {
            key.created_at.clone()
        };
        self.conn
            .execute(
                "INSERT OR REPLACE INTO ssh_keys (id, name, type, public_key, has_passphrase, created_at) \
                 VALUES (?, ?, ?, ?, ?, ?)",
                params![
                    key.id,
                    key.name,
                    key.key_type,
                    key.public_key,
                    if key.has_passphrase { 1 } else { 0 },
                    created,
                ],
            )
            .map_err(|e| e.to_string())?;
        if let Some(pk) = private_key_text {
            if let Some(text) = pk {
                self.save_secret(&format!("key_priv_{}", key.id), "ssh_private_key", &text)?;
            }
        }
        if let Some(pp) = passphrase {
            match pp {
                Some(p) if !p.is_empty() => {
                    self.save_secret(&format!("key_pass_{}", key.id), "ssh_key_passphrase", &p)?
                }
                _ => self.delete_secret(&format!("key_pass_{}", key.id))?,
            }
        }
        Ok(())
    }

    pub fn delete_key(&self, id: &str) -> Result<(), String> {
        for mut server in self.get_servers()? {
            if server.key_id.as_deref() == Some(id) {
                server.key_id = None;
                server.updated_at = now_iso();
                self.store_encrypted_profile(&server.id, &server)?;
            }
        }
        self.conn
            .execute("DELETE FROM ssh_keys WHERE id = ?", params![id])
            .map_err(|e| e.to_string())?;
        self.conn
            .execute(
                "UPDATE servers SET key_id = NULL WHERE key_id = ?",
                params![id],
            )
            .map_err(|e| e.to_string())?;
        self.delete_secret(&format!("key_priv_{id}"))?;
        self.delete_secret(&format!("key_pass_{id}"))?;
        Ok(())
    }

    // -- host keys --------------------------------------------------------

    pub fn get_host_key(&self, hostname: &str, port: u16) -> Result<Option<HostKeyRow>, String> {
        let mut stmt = self
            .conn
            .prepare("SELECT * FROM host_keys WHERE hostname = ? AND port = ?")
            .map_err(|e| e.to_string())?;
        let mut rows = stmt.query_map(params![hostname, port as i64], |row| {
            Ok(HostKeyRow {
                id: row.get("id")?,
                hostname: row.get("hostname")?,
                port: row.get::<_, i64>("port")? as u16,
                algorithm: row.get("algorithm")?,
                fingerprint: row.get("fingerprint")?,
                trusted_at: row.get("trusted_at")?,
                last_seen_at: row.get("last_seen_at")?,
            })
        });
        match rows.as_mut() {
            Ok(iter) => match iter.next() {
                Some(r) => Ok(Some(r.map_err(|e| e.to_string())?)),
                None => Ok(None),
            },
            Err(e) => Err(e.to_string()),
        }
    }

    pub fn save_host_key(&self, hk: &HostKeyRow) -> Result<(), String> {
        self.conn
            .execute(
                "INSERT OR REPLACE INTO host_keys (id, hostname, port, algorithm, fingerprint, trusted_at, last_seen_at) \
                 VALUES (?, ?, ?, ?, ?, ?, ?)",
                params![
                    hk.id,
                    hk.hostname,
                    hk.port as i64,
                    hk.algorithm,
                    hk.fingerprint,
                    hk.trusted_at,
                    hk.last_seen_at,
                ],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    // -- connection history ----------------------------------------------

    pub fn get_connection_history(&self) -> Result<Vec<ConnectionHistoryItem>, String> {
        let mut stmt = self
            .conn
            .prepare(
                "SELECT * FROM connection_history ORDER BY connected_at DESC LIMIT 50",
            )
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok(ConnectionHistoryItem {
                    id: row.get("id")?,
                    server_id: row.get("server_id")?,
                    server_name: row.get("server_name")?,
                    hostname: row.get("hostname")?,
                    port: row.get::<_, i64>("port")? as u16,
                    username: row.get("username")?,
                    connected_at: row.get("connected_at")?,
                })
            })
            .map_err(|e| e.to_string())?;
        let mut out = Vec::new();
        for r in rows {
            out.push(r.map_err(|e| e.to_string())?);
        }
        Ok(out)
    }

    pub fn add_connection_history(&self, item: &ConnectionHistoryItem) -> Result<(), String> {
        self.conn
            .execute(
                "INSERT INTO connection_history (id, server_id, server_name, hostname, port, username, connected_at) \
                 VALUES (?, ?, ?, ?, ?, ?, ?)",
                params![
                    item.id,
                    item.server_id,
                    item.server_name,
                    item.hostname,
                    item.port as i64,
                    item.username,
                    item.connected_at,
                ],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    pub fn clear_connection_history(&self) -> Result<(), String> {
        self.conn
            .execute("DELETE FROM connection_history", [])
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    // -- settings ---------------------------------------------------------

    pub fn get_settings(&self) -> Result<HashMap<String, String>, String> {
        let mut stmt = self
            .conn
            .prepare("SELECT key, value FROM settings")
            .map_err(|e| e.to_string())?;
        let rows = stmt
            .query_map([], |row| {
                Ok((
                    row.get::<_, String>("key")?,
                    row.get::<_, String>("value")?,
                ))
            })
            .map_err(|e| e.to_string())?;
        let mut map = HashMap::new();
        for r in rows {
            let (k, v) = r.map_err(|e| e.to_string())?;
            map.insert(k, v);
        }
        Ok(map)
    }

    pub fn save_setting(&self, key: &str, value: &str) -> Result<(), String> {
        self.conn
            .execute(
                "INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)",
                params![key, value],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    #[allow(dead_code)]
    pub fn get_setting(&self, key: &str) -> Result<Option<String>, String> {
        Ok(self.get_settings()?.remove(key))
    }

    // -- secrets (encrypted blobs in `credentials`) ------------------------

    pub fn save_secret(&self, id: &str, secret_type: &str, plaintext: &str) -> Result<(), String> {
        let encrypted = self.secure.encrypt(plaintext);
        self.conn
            .execute(
                "INSERT OR REPLACE INTO credentials (id, type, encrypted_value, updated_at) VALUES (?, ?, ?, ?)",
                params![id, secret_type, encrypted, now_iso()],
            )
            .map_err(|e| e.to_string())?;
        Ok(())
    }

    /// Returns the decrypted secret, or `None` when absent/undecryptable.
    pub fn get_secret(&self, id: &str) -> Option<String> {
        let mut stmt = self.conn.prepare("SELECT encrypted_value FROM credentials WHERE id = ?").ok()?;
        let mut rows = stmt.query_map(params![id], |row| row.get::<_, String>("encrypted_value")).ok()?;
        let value = rows.next()?.ok()?;
        self.secure.decrypt(&value)
    }

    pub fn delete_secret(&self, id: &str) -> Result<(), String> {
        self.conn
            .execute("DELETE FROM credentials WHERE id = ?", params![id])
            .map_err(|e| e.to_string())?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::{Server, ServerGroup, SshKey};

    fn server(id: &str) -> Server {
        Server {
            id: id.to_string(),
            name: "Test Server".into(),
            hostname: "example.com".into(),
            port: 22,
            username: "bob".into(),
            auth_type: "password".into(),
            key_id: None,
            group_id: None,
            tags: vec!["prod".into()],
            color: None,
            icon: None,
            notes: Some("note".into()),
            favorite: true,
            created_at: "2026-01-01T00:00:00.000Z".into(),
            updated_at: "2026-01-01T00:00:00.000Z".into(),
        }
    }

    #[test]
    fn server_crud_roundtrip() {
        let db = Db::open_memory_for_test();
        db.save_server(&server("s1"), Some(Some("hunter2".into())))
            .unwrap();
        let got = db.get_server("s1").unwrap().unwrap();
        assert_eq!(got.hostname, "example.com");
        assert_eq!(got.username, "bob");
        assert_eq!(got.tags, vec!["prod"]);
        assert!(got.favorite);
        assert_eq!(db.get_secret("server_pwd_s1").as_deref(), Some("hunter2"));
        // Plaintext columns must be masked.
        let raw_host: String = db
            .conn
            .query_row("SELECT hostname FROM servers WHERE id='s1'", [], |r| r.get(0))
            .unwrap();
        assert_eq!(raw_host, MASKED);
        assert_eq!(db.get_servers().unwrap().len(), 1);
        db.delete_server("s1").unwrap();
        assert!(db.get_server("s1").unwrap().is_none());
        assert!(db.get_secret("server_pwd_s1").is_none());
    }

    #[test]
    fn password_cleared_when_empty_credential() {
        let db = Db::open_memory_for_test();
        db.save_server(&server("s1"), Some(Some("pw".into()))).unwrap();
        let mut s = server("s1");
        s.auth_type = "key".into();
        db.save_server(&s, Some(Some(String::new()))).unwrap();
        assert!(db.get_secret("server_pwd_s1").is_none());
    }

    #[test]
    fn groups_and_key_links() {
        let db = Db::open_memory_for_test();
        db.save_group(&ServerGroup {
            id: "g1".into(),
            name: "Prod".into(),
            color: Some("#f00".into()),
            created_at: String::new(),
        })
        .unwrap();
        let mut s = server("s1");
        s.group_id = Some("g1".into());
        s.key_id = Some("k1".into());
        db.save_server(&s, None).unwrap();
        db.save_key(
            &SshKey {
                id: "k1".into(),
                name: "main".into(),
                key_type: "ed25519".into(),
                public_key: "ssh-ed25519 AAAA".into(),
                has_passphrase: false,
                created_at: String::new(),
            },
            Some(Some("PRIV".into())),
            Some(Some("pp".into())),
        )
        .unwrap();
        assert_eq!(db.get_groups().unwrap().len(), 1);
        assert_eq!(db.get_keys().unwrap().len(), 1);
        db.delete_group("g1").unwrap();
        assert_eq!(db.get_server("s1").unwrap().unwrap().group_id, None);
        db.delete_key("k1").unwrap();
        assert_eq!(db.get_server("s1").unwrap().unwrap().key_id, None);
        assert!(db.get_secret("key_priv_k1").is_none());
    }

    #[test]
    fn history_and_settings() {
        let db = Db::open_memory_for_test();
        db.add_connection_history(&ConnectionHistoryItem {
            id: "h1".into(),
            server_id: Some("s1".into()),
            server_name: "Test".into(),
            hostname: "example.com".into(),
            port: 22,
            username: "bob".into(),
            connected_at: now_iso(),
        })
        .unwrap();
        assert_eq!(db.get_connection_history().unwrap().len(), 1);
        db.save_setting("theme", "dark").unwrap();
        assert_eq!(db.get_setting("theme").unwrap().as_deref(), Some("dark"));
        db.clear_connection_history().unwrap();
        assert!(db.get_connection_history().unwrap().is_empty());
    }

    #[test]
    fn host_keys() {
        let db = Db::open_memory_for_test();
        assert!(db.get_host_key("example.com", 22).unwrap().is_none());
        db.save_host_key(&HostKeyRow {
            id: "hk1".into(),
            hostname: "example.com".into(),
            port: 22,
            algorithm: "ssh-ed25519".into(),
            fingerprint: "SHA256:abc".into(),
            trusted_at: now_iso(),
            last_seen_at: now_iso(),
        })
        .unwrap();
        assert_eq!(
            db.get_host_key("example.com", 22)
                .unwrap()
                .unwrap()
                .fingerprint,
            "SHA256:abc"
        );
    }
}
