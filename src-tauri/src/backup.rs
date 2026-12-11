// NexusSSH — encrypted backup & restore (Tauri equivalent of Electron's
// ExportImportService.ts + backupIpc.ts).
//
// File format — byte-for-byte the Electron `.nexuskey` envelope, so backups
// made by the Electron app import here and vice versa:
//   {
//     "app": "NexusSSH", "version": "1.0.0", "format": "encrypted",
//     "timestamp": "<ISO 8601>",
//     "kdf": { "algorithm": "PBKDF2-SHA256", "iterations": 100000,
//              "salt": "<base64, 16 random bytes>" },
//     "cipher": { "algorithm": "AES-256-GCM", "iv": "<base64, 12 bytes>",
//                 "authTag": "<base64, 16 bytes>" },
//     "payload": "<base64, AES-256-GCM ciphertext of the JSON below>"
//   }
// Plaintext payload JSON:
//   { "servers": [...with _secretPassword], "groups": [...],
//     "keys": [...with _secretPrivateKey/_secretPassphrase],
//     "exportedAt": "<ISO 8601>" }
// Wrong password / corrupt file fails GCM authentication and is reported
// as "Decryption failed: Incorrect password or corrupted file." — the
// exact Electron message.

use crate::db::{Db, now_iso};
use aes_gcm::{
    Aes256Gcm, KeyInit, Nonce,
    aead::Aead,
};
use base64::{Engine as _, engine::general_purpose::STANDARD as B64};
use pbkdf2::pbkdf2_hmac;
use rand::Rng;
use serde_json::{Value, json};
use sha2::Sha256;
use std::sync::MutexGuard;

const PBKDF2_ROUNDS: u32 = 100_000;
const MIN_EXPORT_PASSWORD_LEN: usize = 6;

fn derive_key(password: &str, salt: &[u8], rounds: u32) -> [u8; 32] {
    let mut key = [0u8; 32];
    pbkdf2_hmac::<Sha256>(password.as_bytes(), salt, rounds, &mut key);
    key
}

pub fn export_envelope(db: &MutexGuard<Db>, master_password: &str) -> Result<Value, String> {
    if master_password.len() < MIN_EXPORT_PASSWORD_LEN {
        return Err("Encryption password must be at least 6 characters".to_string());
    }
    let servers = db.get_servers()?;
    let groups = db.get_groups()?;
    let keys = db.get_keys()?;

    let mut export_servers = Vec::new();
    for s in &servers {
        let mut v = serde_json::to_value(s).map_err(|e| e.to_string())?;
        if let Some(pw) = db.get_secret(&format!("server_pwd_{}", s.id)) {
            v["_secretPassword"] = Value::String(pw);
        }
        export_servers.push(v);
    }
    let mut export_keys = Vec::new();
    for k in &keys {
        let mut v = serde_json::to_value(k).map_err(|e| e.to_string())?;
        if let Some(pk) = db.get_secret(&format!("key_priv_{}", k.id)) {
            v["_secretPrivateKey"] = Value::String(pk);
        }
        if let Some(pp) = db.get_secret(&format!("key_pass_{}", k.id)) {
            v["_secretPassphrase"] = Value::String(pp);
        }
        export_keys.push(v);
    }

    let data = serde_json::to_string(&json!({
        "servers": export_servers,
        "groups": groups,
        "keys": export_keys,
        "exportedAt": now_iso(),
    }))
    .map_err(|e| e.to_string())?;

    let mut salt = [0u8; 16];
    rand::rng().fill_bytes(&mut salt);
    let key = derive_key(master_password, &salt, PBKDF2_ROUNDS);
    let mut iv = [0u8; 12];
    rand::rng().fill_bytes(&mut iv);
    let cipher = Aes256Gcm::new_from_slice(&key).expect("AES-256 key length");
    let nonce = Nonce::try_from(&iv[..]).expect("12-byte nonce");
    let mut out = cipher
        .encrypt(&nonce, data.as_bytes())
        .map_err(|e| e.to_string())?;
    let tag = out.split_off(out.len() - 16);

    Ok(json!({
        "app": "NexusSSH",
        "version": "1.0.0",
        "format": "encrypted",
        "timestamp": now_iso(),
        "kdf": {
            "algorithm": "PBKDF2-SHA256",
            "iterations": PBKDF2_ROUNDS,
            "salt": B64.encode(salt),
        },
        "cipher": {
            "algorithm": "AES-256-GCM",
            "iv": B64.encode(iv),
            "authTag": B64.encode(tag),
        },
        "payload": B64.encode(out),
    }))
}

pub fn import_envelope(
    db: &MutexGuard<Db>,
    envelope: &Value,
    master_password: &str,
) -> Result<Value, String> {
    if envelope.get("app").and_then(|v| v.as_str()) != Some("NexusSSH")
        || envelope.get("format").and_then(|v| v.as_str()) != Some("encrypted")
    {
        return Err(
            "Invalid backup file format. Expected NexusSSH encrypted backup.".to_string(),
        );
    }
    let salt_b64 = envelope
        .pointer("/kdf/salt")
        .and_then(|v| v.as_str())
        .ok_or("Invalid backup file: missing kdf.salt")?;
    let iterations = envelope
        .pointer("/kdf/iterations")
        .and_then(|v| v.as_u64())
        .unwrap_or(PBKDF2_ROUNDS as u64) as u32;
    let iv_b64 = envelope
        .pointer("/cipher/iv")
        .and_then(|v| v.as_str())
        .ok_or("Invalid backup file: missing cipher.iv")?;
    let tag_b64 = envelope
        .pointer("/cipher/authTag")
        .and_then(|v| v.as_str())
        .ok_or("Invalid backup file: missing cipher.authTag")?;
    let payload_b64 = envelope
        .get("payload")
        .and_then(|v| v.as_str())
        .ok_or("Invalid backup file: missing payload")?;

    let salt = B64.decode(salt_b64).map_err(|_| "Invalid backup file: bad salt".to_string())?;
    let iv = B64.decode(iv_b64).map_err(|_| "Invalid backup file: bad iv".to_string())?;
    let tag = B64.decode(tag_b64).map_err(|_| "Invalid backup file: bad authTag".to_string())?;
    let mut data =
        B64.decode(payload_b64).map_err(|_| "Invalid backup file: bad payload".to_string())?;
    if iv.len() != 12 || tag.len() != 16 {
        return Err("Decryption failed: Incorrect password or corrupted file.".to_string());
    }
    data.extend_from_slice(&tag);
    let key = derive_key(master_password, &salt, iterations);
    let cipher = Aes256Gcm::new_from_slice(&key).expect("AES-256 key length");
    let nonce = Nonce::try_from(&iv[..]).expect("12-byte nonce");
    let plain = cipher
        .decrypt(&nonce, data.as_ref())
        .map_err(|_| "Decryption failed: Incorrect password or corrupted file.".to_string())?;
    let text = String::from_utf8(plain)
        .map_err(|_| "Decryption failed: Incorrect password or corrupted file.".to_string())?;
    let parsed: Value =
        serde_json::from_str(&text).map_err(|_| "Invalid backup file: bad payload JSON".to_string())?;

    let mut groups_imported = 0u32;
    if let Some(groups) = parsed.get("groups").and_then(|v| v.as_array()) {
        for g in groups {
            let group: crate::commands::ServerGroup =
                serde_json::from_value(g.clone()).map_err(|e| e.to_string())?;
            db.save_group(&group)?;
            groups_imported += 1;
        }
    }
    let mut keys_imported = 0u32;
    if let Some(keys) = parsed.get("keys").and_then(|v| v.as_array()) {
        for k in keys {
            let mut kv = k.clone();
            let private = kv
                .as_object_mut()
                .and_then(|o| o.remove("_secretPrivateKey"))
                .and_then(|v| v.as_str().map(str::to_string));
            let passphrase = kv
                .as_object_mut()
                .and_then(|o| o.remove("_secretPassphrase"))
                .and_then(|v| v.as_str().map(str::to_string));
            let key: crate::commands::SshKey =
                serde_json::from_value(kv).map_err(|e| e.to_string())?;
            db.save_key(&key, private.map(Some), passphrase.map(Some))?;
            keys_imported += 1;
        }
    }
    let mut servers_imported = 0u32;
    if let Some(servers) = parsed.get("servers").and_then(|v| v.as_array()) {
        for s in servers {
            let mut sv = s.clone();
            let password = sv
                .as_object_mut()
                .and_then(|o| o.remove("_secretPassword"))
                .and_then(|v| v.as_str().map(str::to_string));
            let server: crate::commands::Server =
                serde_json::from_value(sv).map_err(|e| e.to_string())?;
            db.save_server(&server, password.map(Some))?;
            servers_imported += 1;
        }
    }

    Ok(json!({
        "serversImported": servers_imported,
        "groupsImported": groups_imported,
        "keysImported": keys_imported,
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::commands::{Server, ServerGroup};
    use crate::db::Db;

    // Envelope produced by Electron's ExportImportService (Node crypto,
    // password "test-password-123"). Payload: 1 server (s1, password
    // "hunter2") + 1 group (g1) + 0 keys.
    const ELECTRON_ENVELOPE: &str = r#"{"app":"NexusSSH","version":"1.0.0","format":"encrypted","timestamp":"2026-01-01T00:00:00.000Z","kdf":{"algorithm":"PBKDF2-SHA256","iterations":100000,"salt":"R1vx0uAbELR1bseg/ZDXng=="},"cipher":{"algorithm":"AES-256-GCM","iv":"/MuW7pJ6RggR4q1x","authTag":"gk29pead0HPimV9IEHeChg=="},"payload":"vqtqbSkHer82TZ2BdeGmrDgrl/lx/P6vpWPlCJo52sT666KRQI4rJKSi/3lTMHqrwIAmPtiWlGWmyOhjp6RZTTghU62MZ46c18A+vm25upq4O222XT6Gtn7hydwedVcwgAspoPVYkRhivPvo6BNR3YZof5WWUaefd2lEknvpUIqewNJzDjtfcMbh2aPiaBXxpSFUp6rKqJGOO4OQf0I8y76NVXA5M8/eujuCLYvbCj/8e6wiGcMgENyLP3xJ2iiXZ8PactmQ6pd6c5tPW/WQuqxvfYVglCNeeFEb7EXv8tXjCFw041uFeLbY9nHE7Ih233v9nK/gR3n8eu3omtLypgB2IDkFA3UJT26nu7LPpyHFw5FxN1W4WNr1T51saWhT3TYE3HemDJNAIydqxUmn+OivC1/OQO6WOXALyb5vSTfgta7pvyEx8T63CxMhL6f/Lj77icy8b2vGro/vaYkQ5uiUIpgg8xWX8OIm337SXsKr79Xg7lK5hMW5k/ohbiVlzsgdu9wvtrH3bGUVhx8v6jDmXFTaXGW5BYwebKuxjAv9d4ueD0hruFlLb/BFCAI7kplBa6CzyED74MULGFhkH3qYIhjPAgB9z74vKDipCA=="}"#;

    fn seeded_db() -> std::sync::Mutex<Db> {
        let m = std::sync::Mutex::new(Db::open_memory_for_test());
        let db = m.lock().unwrap();
        db.save_group(&ServerGroup {
            id: "g1".into(),
            name: "Prod".into(),
            color: Some("#ff0000".into()),
            created_at: "2026-01-01T00:00:00.000Z".into(),
        })
        .unwrap();
        db.save_server(
            &Server {
                id: "s1".into(),
                name: "Test Server".into(),
                hostname: "example.com".into(),
                port: 22,
                username: "bob".into(),
                auth_type: "password".into(),
                key_id: None,
                group_id: Some("g1".into()),
                tags: vec![],
                color: None,
                icon: None,
                notes: None,
                favorite: false,
                created_at: "2026-01-01T00:00:00.000Z".into(),
                updated_at: "2026-01-01T00:00:00.000Z".into(),
            },
            Some(Some("hunter2".into())),
        )
        .unwrap();
        drop(db);
        m
    }

    #[test]
    fn electron_envelope_imports() {
        let m = std::sync::Mutex::new(Db::open_memory_for_test());
        let db = m.lock().unwrap();
        let env: Value = serde_json::from_str(ELECTRON_ENVELOPE).unwrap();
        let stats = import_envelope(&db, &env, "test-password-123").unwrap();
        assert_eq!(stats["serversImported"], 1);
        assert_eq!(stats["groupsImported"], 1);
        assert_eq!(stats["keysImported"], 0);
        assert_eq!(db.get_server("s1").unwrap().unwrap().hostname, "example.com");
        assert_eq!(db.get_secret("server_pwd_s1").as_deref(), Some("hunter2"));
        // Wrong password must fail with the Electron message.
        let err = import_envelope(&db, &env, "wrong-password").unwrap_err();
        assert!(err.contains("Decryption failed"), "{err}");
    }

    #[test]
    fn rust_envelope_roundtrips() {
        let m = seeded_db();
        let env = {
            let db = m.lock().unwrap();
            export_envelope(&db, "export-pw-123").unwrap()
        };
        assert_eq!(env["app"], "NexusSSH");
        assert_eq!(env["kdf"]["algorithm"], "PBKDF2-SHA256");
        assert_eq!(env["kdf"]["iterations"], 100000);
        assert_eq!(env["cipher"]["algorithm"], "AES-256-GCM");
        let m2 = std::sync::Mutex::new(Db::open_memory_for_test());
        let db2 = m2.lock().unwrap();
        let stats = import_envelope(&db2, &env, "export-pw-123").unwrap();
        assert_eq!(stats["serversImported"], 1);
        assert_eq!(stats["groupsImported"], 1);
        assert_eq!(db2.get_secret("server_pwd_s1").as_deref(), Some("hunter2"));
        assert!(export_envelope(&db2, "short").is_err());
    }
}
