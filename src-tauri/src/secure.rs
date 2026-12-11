// NexusSSH — secure credential storage (Tauri equivalent of Electron's
// SecureStorageService + safeStorage).
//
// Electron stored secrets as opaque blobs in SQLite (`credentials` table and
// the servers table `encrypted_profile` column):
//   - `dpapi:<base64>` — OS-encrypted via Electron safeStorage (DPAPI on
//     Windows, libsecret/Chromium key on Linux).
//   - `aes:{iv,tag,data}` (base64 JSON) — AES-256-GCM fallback with a
//     machine-bound key (SHA-256 of "<hostname>-<username>-salt-v1").
//
// This implementation keeps the same *shape* so the database layout and the
// backup format are unchanged, but the encryption key is a random 32-byte
// master key held in the OS keyring (service "NexusSSH", account
// "master-key"). All secret blobs are `aes:<base64 JSON {iv,tag,data}>`
// encrypted with AES-256-GCM under that master key, so the ciphertext can
// live in SQLite while the key lives in the OS credential store — exactly
// the security property Electron's safeStorage provided.
//
// Migration notes:
// - `aes:` blobs written by Electron's fallback path are still decryptable:
//   decryption tries the master key first, then the legacy machine-derived
//   key (same derivation as SecureStorageService.ts).
// - `dpapi:` blobs written by Electron's safeStorage CANNOT be decrypted
//   here: Electron/Chromium encrypts with a key held in its own keyring
//   entry ("Electron Safe Storage") using Chromium's OSCrypt scheme, which
//   this backend does not reproduce. Callers treat an undecryptable
//   `dpapi:` blob as "secret unavailable" and fall back to the legacy
//   plaintext columns (see db.rs). No Electron database with `dpapi:` blobs
//   was found on ZueS (no ~/.config/NexusSSH existed at migration time),
//   so this is a documented limitation, not a live regression.

use aes_gcm::{
    Aes256Gcm, KeyInit, Nonce,
    aead::Aead,
};
use base64::{Engine as _, engine::general_purpose::STANDARD as B64};
use rand::Rng;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};

const KEYRING_SERVICE: &str = "NexusSSH";
const KEYRING_ACCOUNT: &str = "master-key";
const MASTER_KEY_FILE: &str = "master.key";

#[derive(Debug, Serialize, Deserialize)]
struct AesBlob {
    iv: String,
    tag: String,
    data: String,
}

/// Holds the 32-byte master key used to encrypt every secret blob.
pub struct SecureStorage {
    key: [u8; 32],
}

impl SecureStorage {
    /// Test / in-memory constructor: use an explicit key, no keyring access.
    #[cfg(test)]
    pub fn with_key(key: [u8; 32]) -> Self {
        Self { key }
    }

    /// Load (or create) the master key for this machine.
    ///
    /// Order: OS keyring entry → fallback file `<app_data>/master.key`
    /// (0600). If neither exists, generate a fresh key and store it in the
    /// keyring, falling back to the file when the keyring is unavailable
    /// (e.g. no Secret Service on a headless session).
    pub fn load(app_data_dir: &Path) -> Self {
        if let Ok(entry) = keyring::Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT) {
            if let Ok(stored) = entry.get_password() {
                if let Ok(bytes) = B64.decode(stored.trim()) {
                    if bytes.len() == 32 {
                        let mut key = [0u8; 32];
                        key.copy_from_slice(&bytes);
                        return Self { key };
                    }
                }
            }
        }
        let file = app_data_dir.join(MASTER_KEY_FILE);
        if let Ok(contents) = std::fs::read_to_string(&file) {
            if let Ok(bytes) = B64.decode(contents.trim()) {
                if bytes.len() == 32 {
                    let mut key = [0u8; 32];
                    key.copy_from_slice(&bytes);
                    return Self { key };
                }
            }
        }
        let mut key = [0u8; 32];
        rand::rng().fill_bytes(&mut key);
        let encoded = B64.encode(key);
        let stored_in_keyring = keyring::Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT)
            .and_then(|e| e.set_password(&encoded))
            .is_ok();
        if !stored_in_keyring {
            // Last resort: keep the key in a 0600 file inside the app data
            // dir (same trade-off Electron made with its fallback key).
            let _ = std::fs::create_dir_all(app_data_dir);
            let _ = std::fs::write(&file, format!("{encoded}\n"));
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;
                let _ = std::fs::set_permissions(&file, std::fs::Permissions::from_mode(0o600));
            }
        }
        Self { key }
    }

    /// Machine-bound key derivation used by Electron's fallback path
    /// (SecureStorageService.ts): SHA-256("<hostname>-<username>-salt-v1").
    pub fn legacy_machine_key() -> [u8; 32] {
        let hostname = get_hostname();
        let username = whoami_username();
        let material = format!("{hostname}-{username}-salt-v1");
        let digest = Sha256::digest(material.as_bytes());
        let mut key = [0u8; 32];
        key.copy_from_slice(&digest);
        key
    }

    fn encrypt_with_key(key: &[u8; 32], plaintext: &str) -> String {
        let cipher = Aes256Gcm::new_from_slice(key).expect("AES-256 key length");
        let mut iv = [0u8; 12];
        rand::rng().fill_bytes(&mut iv);
        let nonce = Nonce::try_from(&iv[..]).expect("12-byte nonce");
        // aes-gcm appends the 16-byte auth tag to the ciphertext.
        let mut out = cipher
            .encrypt(&nonce, plaintext.as_bytes())
            .expect("AES-GCM encryption");
        let tag = out.split_off(out.len() - 16);
        let blob = AesBlob {
            iv: B64.encode(iv),
            tag: B64.encode(tag),
            data: B64.encode(out),
        };
        format!("aes:{}", serde_json::to_string(&blob).expect("blob JSON"))
    }

    fn decrypt_with_key(key: &[u8; 32], blob_json: &str) -> Option<String> {
        let blob: AesBlob = serde_json::from_str(blob_json).ok()?;
        let iv = B64.decode(&blob.iv).ok()?;
        let tag = B64.decode(&blob.tag).ok()?;
        let mut data = B64.decode(&blob.data).ok()?;
        if iv.len() != 12 || tag.len() != 16 {
            return None;
        }
        data.extend_from_slice(&tag);
        let cipher = Aes256Gcm::new_from_slice(key).ok()?;
        let nonce = Nonce::try_from(&iv[..]).ok()?;
        let plain = cipher.decrypt(&nonce, data.as_ref()).ok()?;
        String::from_utf8(plain).ok()
    }

    /// Encrypt a secret into an `aes:<json>` blob for storage in SQLite.
    pub fn encrypt(&self, plaintext: &str) -> String {
        if plaintext.is_empty() {
            return String::new();
        }
        Self::encrypt_with_key(&self.key, plaintext)
    }

    /// Decrypt a blob produced by [`SecureStorage::encrypt`] (or by
    /// Electron's `aes:` fallback). Returns `None` for `dpapi:` blobs and
    /// for anything undecryptable — callers must NOT treat that as fatal.
    pub fn decrypt(&self, ciphertext: &str) -> Option<String> {
        if ciphertext.is_empty() {
            return Some(String::new());
        }
        if let Some(rest) = ciphertext.strip_prefix("aes:") {
            if let Some(v) = Self::decrypt_with_key(&self.key, rest) {
                return Some(v);
            }
            // Legacy Electron fallback blob (machine-bound key).
            let legacy = Self::legacy_machine_key();
            return Self::decrypt_with_key(&legacy, rest);
        }
        // `dpapi:` blobs are Electron safeStorage output; see module docs.
        None
    }

}

fn get_hostname() -> String {
    // Implemented below via gethostname syscall-free std approach.
    std::env::var("HOSTNAME").unwrap_or_else(|_| {
        std::fs::read_to_string("/proc/sys/kernel/hostname")
            .map(|s| s.trim().to_string())
            .unwrap_or_else(|_| "nexus-host".to_string())
    })
}

fn whoami_username() -> String {
    std::env::var("USER")
        .or_else(|_| std::env::var("USERNAME"))
        .unwrap_or_else(|_| "nexus-user".to_string())
}

/// App-data directory helper: Tauri's app data dir when available, else
/// `~/.local/share/com.nexusssh.app`.
pub fn default_app_data_dir() -> PathBuf {
    if let Some(dir) = dirs::data_dir() {
        return dir.join("com.nexusssh.app");
    }
    PathBuf::from(".")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn storage() -> SecureStorage {
        SecureStorage::with_key([7u8; 32])
    }

    #[test]
    fn roundtrip() {
        let s = storage();
        let blob = s.encrypt("s3cr3t password\nwith newline");
        assert!(blob.starts_with("aes:"));
        assert_eq!(s.decrypt(&blob).as_deref(), Some("s3cr3t password\nwith newline"));
        // Random IV: two encryptions differ.
        assert_ne!(s.encrypt("x"), s.encrypt("x"));
    }

    #[test]
    fn empty_is_empty() {
        let s = storage();
        assert_eq!(s.encrypt(""), "");
        assert_eq!(s.decrypt("").as_deref(), Some(""));
    }

    #[test]
    fn dpapi_blob_is_undecryptable_but_not_fatal() {
        let s = storage();
        assert_eq!(s.decrypt("dpapi:AAAAbbbb"), None);
        assert_eq!(s.decrypt("garbage"), None);
    }

    #[test]
    fn legacy_machine_key_blob_decrypts() {
        // Build an Electron-fallback-style blob with the machine key and
        // check our decrypt path accepts it (same derivation as
        // SecureStorageService.ts).
        let key = SecureStorage::legacy_machine_key();
        let blob = SecureStorage::encrypt_with_key(&key, "hello-secret");
        let s = storage(); // different master key — must fall back to legacy
        assert_eq!(s.decrypt(&blob).as_deref(), Some("hello-secret"));
    }
}
