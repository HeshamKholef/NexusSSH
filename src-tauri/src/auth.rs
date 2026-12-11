// NexusSSH — app lock (master password) + 2FA TOTP (Tauri equivalent of
// Electron's AuthService.ts + the auth handlers in authIpc.ts).
//
// - Master password: PBKDF2-HMAC-SHA256, 100,000 rounds, 32-byte key,
//   16-byte random salt (hex). Stored as settings `app_lock_enabled`,
//   `app_lock_salt`, `app_lock_hash` — byte-for-byte the same scheme as
//   Electron, so an existing lock keeps working.
// - TOTP: RFC 6238, SHA-1, 30 s step, ±1 step window, 6 digits, secret is
//   20 random bytes base32-encoded (same as Electron). The 2FA secret is
//   stored via the encrypted `credentials` table (`app_2fa_secret`).
// - QR code: rendered in Rust as a PNG data URL (dark `#00f0ff` modules on
//   `#08090f`, margin 1 module) — same colours Electron's `qrcode`
//   package used. The otpauth:// URL is `otpauth://totp/NexusSSH?...`.

use crate::db::Db;
use base64::{Engine as _, engine::general_purpose::STANDARD as B64};
use hmac::{Hmac, Mac};
use pbkdf2::pbkdf2_hmac;
use rand::Rng;
use sha1::Sha1;
use sha2::Sha256;
use std::sync::MutexGuard;

const PBKDF2_ROUNDS: u32 = 100_000;
const MIN_PASSWORD_LEN: usize = 4;

pub struct AuthResult2 {
    pub success: bool,
    pub error: Option<String>,
}

fn ok() -> AuthResult2 {
    AuthResult2 {
        success: true,
        error: None,
    }
}

fn fail(msg: &str) -> AuthResult2 {
    AuthResult2 {
        success: false,
        error: Some(msg.to_string()),
    }
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    if a.len() != b.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a.iter().zip(b.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn derive(password: &str, salt_hex: &str) -> Result<[u8; 32], String> {
    let salt = hex::decode(salt_hex).map_err(|_| "Invalid stored salt".to_string())?;
    let mut out = [0u8; 32];
    pbkdf2_hmac::<Sha256>(password.as_bytes(), &salt, PBKDF2_ROUNDS, &mut out);
    Ok(out)
}

// -- master password -------------------------------------------------------

pub fn set_master_password(db: &MutexGuard<Db>, password: &str) -> AuthResult2 {
    if password.len() < MIN_PASSWORD_LEN {
        return fail("Master password must be at least 4 characters");
    }
    let mut salt_bytes = [0u8; 16];
    rand::rng().fill_bytes(&mut salt_bytes);
    let salt = hex::encode(salt_bytes);
    let mut out = [0u8; 32];
    pbkdf2_hmac::<Sha256>(password.as_bytes(), &salt_bytes, PBKDF2_ROUNDS, &mut out);
    let hash = hex::encode(out);
    if let Err(e) = db.save_setting("app_lock_enabled", "true") {
        return fail(&e);
    }
    if let Err(e) = db.save_setting("app_lock_salt", &salt) {
        return fail(&e);
    }
    if let Err(e) = db.save_setting("app_lock_hash", &hash) {
        return fail(&e);
    }
    ok()
}

pub fn verify_master_password(db: &MutexGuard<Db>, password: &str) -> bool {
    let settings = match db.get_settings() {
        Ok(s) => s,
        Err(_) => return true,
    };
    if settings.get("app_lock_enabled").map(|v| v.as_str()) != Some("true") {
        return true;
    }
    let (Some(salt), Some(expected)) = (
        settings.get("app_lock_salt"),
        settings.get("app_lock_hash"),
    ) else {
        return true;
    };
    if salt.is_empty() || expected.is_empty() {
        return true;
    }
    match derive(password, salt) {
        Ok(hash) => {
            let expected_bytes = match hex::decode(expected) {
                Ok(b) => b,
                Err(_) => return false,
            };
            constant_time_eq(&hash, &expected_bytes)
        }
        Err(_) => false,
    }
}

pub fn disable_master_password(db: &MutexGuard<Db>, current_password: &str) -> AuthResult2 {
    if !verify_master_password(db, current_password) {
        return fail("Incorrect password");
    }
    for (k, v) in [
        ("app_lock_enabled", "false"),
        ("app_2fa_enabled", "false"),
        ("app_lock_hash", ""),
        ("app_lock_salt", ""),
    ] {
        if let Err(e) = db.save_setting(k, v) {
            return fail(&e);
        }
    }
    if let Err(e) = db.delete_secret("app_2fa_secret") {
        return fail(&e);
    }
    ok()
}

// -- TOTP ------------------------------------------------------------------

const B32_ALPHABET: &[u8; 32] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

pub fn base32_encode(data: &[u8]) -> String {
    let mut out = String::new();
    let mut bits = 0u32;
    let mut value = 0u32;
    for &b in data {
        value = (value << 8) | b as u32;
        bits += 8;
        while bits >= 5 {
            out.push(B32_ALPHABET[((value >> (bits - 5)) & 31) as usize] as char);
            bits -= 5;
        }
    }
    if bits > 0 {
        out.push(B32_ALPHABET[((value << (5 - bits)) & 31) as usize] as char);
    }
    out
}

pub fn base32_decode(s: &str) -> Vec<u8> {
    let mut bits = 0u32;
    let mut value = 0u32;
    let mut out = Vec::new();
    for c in s.trim_end_matches('=').to_uppercase().chars() {
        let Some(idx) = B32_ALPHABET.iter().position(|&a| a as char == c) else {
            continue;
        };
        value = (value << 5) | idx as u32;
        bits += 5;
        if bits >= 8 {
            out.push(((value >> (bits - 8)) & 0xff) as u8);
            bits -= 8;
        }
    }
    out
}

fn totp_at(secret: &str, epoch_secs: u64) -> Option<String> {
    let key = base32_decode(secret);
    if key.is_empty() {
        return None;
    }
    let counter = epoch_secs / 30;
    let msg = counter.to_be_bytes();
    let mut mac = Hmac::<Sha1>::new_from_slice(&key).ok()?;
    mac.update(&msg);
    let hmac = mac.finalize().into_bytes();
    let start = (hmac[hmac.len() - 1] & 0x0f) as usize;
    let code = ((u32::from(hmac[start]) & 0x7f) << 24)
        | (u32::from(hmac[start + 1]) << 16)
        | (u32::from(hmac[start + 2]) << 8)
        | u32::from(hmac[start + 3]);
    Some(format!("{:06}", code % 1_000_000))
}

pub fn verify_totp_code(secret: &str, token: &str) -> bool {
    let token = token.trim();
    if token.len() != 6 || !token.bytes().all(|b| b.is_ascii_digit()) {
        return false;
    }
    let now = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    // ±1 step window, same as Electron.
    for offset in [-30i64, 0, 30] {
        let t = now.saturating_add_signed(offset);
        if totp_at(secret, t).as_deref() == Some(token) {
            return true;
        }
    }
    false
}

pub fn generate_2fa_secret() -> (String, String) {
    let mut bytes = [0u8; 20];
    rand::rng().fill_bytes(&mut bytes);
    let secret = base32_encode(&bytes);
    let otpauth = format!("otpauth://totp/NexusSSH?secret={secret}&issuer=NexusSSH");
    (secret, otpauth)
}

pub fn enable_2fa(db: &MutexGuard<Db>, secret: &str, verification_code: &str) -> AuthResult2 {
    if !verify_totp_code(secret, verification_code) {
        return fail("Invalid 6-digit code. Please try again.");
    }
    if let Err(e) = db.save_secret("app_2fa_secret", "totp", secret) {
        return fail(&e);
    }
    if let Err(e) = db.save_setting("app_2fa_enabled", "true") {
        return fail(&e);
    }
    ok()
}

pub fn disable_2fa(db: &MutexGuard<Db>) -> AuthResult2 {
    if let Err(e) = db.save_setting("app_2fa_enabled", "false") {
        return fail(&e);
    }
    if let Err(e) = db.delete_secret("app_2fa_secret") {
        return fail(&e);
    }
    ok()
}

pub fn verify_login_2fa(db: &MutexGuard<Db>, token: &str) -> bool {
    let settings = match db.get_settings() {
        Ok(s) => s,
        Err(_) => return true,
    };
    if settings.get("app_2fa_enabled").map(|v| v.as_str()) != Some("true") {
        return true;
    }
    let Some(secret) = db.get_secret("app_2fa_secret") else {
        return true;
    };
    verify_totp_code(&secret, token)
}

pub fn get_security_status(db: &MutexGuard<Db>) -> (bool, bool) {
    let settings = db.get_settings().unwrap_or_default();
    (
        settings.get("app_lock_enabled").map(|v| v.as_str()) == Some("true"),
        settings.get("app_2fa_enabled").map(|v| v.as_str()) == Some("true"),
    )
}

/// Render a QR code as a PNG data URL: cyan `#00f0ff` modules on `#08090f`,
/// 1-module margin, 8 px per module (Electron `qrcode` parity in colours).
pub fn qr_data_url(otpauth_url: &str) -> Result<String, String> {
    let code = qrcode::QrCode::new(otpauth_url.as_bytes()).map_err(|e| e.to_string())?;
    let modules = code.width() as u32;
    let margin = 1u32;
    let scale = 8u32;
    let size = (modules + margin * 2) * scale;
    let dark = [0x00u8, 0xf0, 0xff];
    let light = [0x08u8, 0x09, 0x0f];
    let mut pixels = vec![0u8; (size * size * 3) as usize];
    for y in 0..size {
        for x in 0..size {
            let mx = x / scale;
            let my = y / scale;
            let on = if mx >= margin
                && my >= margin
                && mx < margin + modules
                && my < margin + modules
            {
                code[(mx as usize - margin as usize, my as usize - margin as usize)]
                    == qrcode::Color::Dark
            } else {
                false
            };
            let c = if on { dark } else { light };
            let off = ((y * size + x) * 3) as usize;
            pixels[off..off + 3].copy_from_slice(&c);
        }
    }
    let mut png_bytes = Vec::new();
    {
        let mut enc = png::Encoder::new(&mut png_bytes, size, size);
        enc.set_color(png::ColorType::Rgb);
        enc.set_depth(png::BitDepth::Eight);
        let mut writer = enc.write_header().map_err(|e| e.to_string())?;
        writer
            .write_image_data(&pixels)
            .map_err(|e| e.to_string())?;
    }
    Ok(format!("data:image/png;base64,{}", B64.encode(png_bytes)))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::db::Db;

    #[test]
    fn master_password_roundtrip() {
        let m = std::sync::Mutex::new(Db::open_memory_for_test());
        let g = m.lock().unwrap();
        assert!(set_master_password(&g, "correct horse").success);
        assert!(verify_master_password(&g, "correct horse"));
        assert!(!verify_master_password(&g, "wrong"));
        assert!(!set_master_password(&g, "abc").success); // < 4 chars
        assert!(disable_master_password(&g, "wrong").error.is_some());
        assert!(disable_master_password(&g, "correct horse").success);
        assert!(verify_master_password(&g, "anything")); // lock off now
    }

    #[test]
    fn totp_rfc6238_vectors() {
        // RFC 6238 SHA-1 test secret, ASCII "12345678901234567890".
        let secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
        assert_eq!(totp_at(secret, 59).as_deref(), Some("287082"));
        assert_eq!(totp_at(secret, 1_111_111_109).as_deref(), Some("081804"));
        assert_eq!(totp_at(secret, 1_234_567_890).as_deref(), Some("005924"));
        assert_eq!(totp_at(secret, 2_000_000_000).as_deref(), Some("279037"));
        assert_eq!(base32_decode(secret).len(), 20);
    }

    #[test]
    fn qr_is_png_data_url() {
        let url = qr_data_url("otpauth://totp/NexusSSH?secret=ABC&issuer=NexusSSH").unwrap();
        assert!(url.starts_with("data:image/png;base64,"));
        let raw = B64.decode(url.trim_start_matches("data:image/png;base64,")).unwrap();
        assert_eq!(&raw[1..4], b"PNG");
        assert!(raw.len() > 500);
    }
}
