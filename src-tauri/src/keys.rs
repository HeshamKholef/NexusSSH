// NexusSSH — SSH key generation & validation (Tauri equivalent of
// Electron's KeygenService.ts + the key handlers in keyIpc.ts).
//
// - Generation: Ed25519 or RSA (2048/4096) via the `ssh-key` crate.
//   Private keys are emitted as OpenSSH PEM (`to_openssh`); with a
//   passphrase they are encrypted with AES-256-CTR + bcrypt-PBKDF, the
//   standard OpenSSH format — `ssh-keygen` and Electron both read them.
//   Public keys are the OpenSSH one-line format; fingerprints are
//   `SHA256:<base64-nopad>` of the wire-format public key, same as
//   Electron's KeygenService and `ssh-keygen -l`.
// - Validation: ports Electron's `parseKey` — normalizes pasted text
//   (missing BEGIN/END lines, CRLF, raw base64), then tries, in order:
//   OpenSSH PEM, PuTTY `.ppk` (v2/v3), PKCS#1 RSA PEM, PKCS#8 PEM
//   (RSA + Ed25519). Wrong passphrases produce the same friendly errors
//   Electron did. SEC1 EC keys (`BEGIN EC PRIVATE KEY`) are NOT supported
//   by the `ssh-key` crate's parsers — see the error message in
//   `parse_key`; OpenSSH-format ECDSA keys parse fine.

use serde_json::{Value, json};
use ssh_key::{
    Algorithm, HashAlg, LineEnding, PrivateKey,
    private::{Ed25519Keypair, KeypairData, RsaKeypair},
};

pub struct GeneratedKeyParts {
    pub public_key: String,
    pub private_key: String,
    pub fingerprint: String,
}

fn fingerprint_of(key: &PrivateKey) -> String {
    key.public_key()
        .fingerprint(HashAlg::Sha256)
        .to_string()
}

fn finalize(mut key: PrivateKey, passphrase: Option<&str>) -> Result<GeneratedKeyParts, String> {
    let fingerprint = fingerprint_of(&key);
    let public_key = key.public_key().to_string();
    if let Some(pw) = passphrase.filter(|p| !p.is_empty()) {
        key = key.encrypt(&mut rand::rng(), pw).map_err(|e| e.to_string())?;
    }
    let private_key = key
        .to_openssh(LineEnding::LF)
        .map_err(|e| e.to_string())?
        .to_string();
    Ok(GeneratedKeyParts {
        public_key,
        private_key,
        fingerprint,
    })
}

pub fn generate_ed25519(comment: &str, passphrase: Option<&str>) -> Result<GeneratedKeyParts, String> {
    let mut key = PrivateKey::random(&mut rand::rng(), Algorithm::Ed25519).map_err(|e| e.to_string())?;
    key.set_comment(comment);
    finalize(key, passphrase)
}

pub fn generate_rsa(bits: u32, comment: &str, passphrase: Option<&str>) -> Result<GeneratedKeyParts, String> {
    let bits = match bits {
        0 => 2048,
        b if b < 1024 => 2048,
        b => b as usize,
    };
    let kp = RsaKeypair::random(&mut rand::rng(), bits).map_err(|e| e.to_string())?;
    let key = PrivateKey::new(KeypairData::from(kp), comment).map_err(|e| e.to_string())?;
    finalize(key, passphrase)
}

/// Port of Electron's `normalizeKeyText` (KeygenService.ts).
pub fn normalize_key_text(raw: &str) -> String {
    let mut text = raw.trim().replace("\r\n", "\n");
    if !text.contains("BEGIN") && text.contains("END OPENSSH PRIVATE KEY") {
        text = format!("-----BEGIN OPENSSH PRIVATE KEY-----\n{text}");
    } else if !text.contains("BEGIN") && text.contains("END RSA PRIVATE KEY") {
        text = format!("-----BEGIN RSA PRIVATE KEY-----\n{text}");
    } else if !text.contains("BEGIN") && text.contains("END PRIVATE KEY") {
        text = format!("-----BEGIN PRIVATE KEY-----\n{text}");
    } else if !text.contains("BEGIN") && text.contains("END EC PRIVATE KEY") {
        text = format!("-----BEGIN EC PRIVATE KEY-----\n{text}");
    }
    if text.contains("BEGIN OPENSSH PRIVATE KEY") && !text.contains("END") {
        text = format!("{text}\n-----END OPENSSH PRIVATE KEY-----");
    } else if text.contains("BEGIN RSA PRIVATE KEY") && !text.contains("END") {
        text = format!("{text}\n-----END RSA PRIVATE KEY-----");
    } else if text.contains("BEGIN PRIVATE KEY") && !text.contains("END") {
        text = format!("{text}\n-----END PRIVATE KEY-----");
    }
    if !text.starts_with("-----BEGIN") && !text.starts_with("PuTTY-User-Key-File") {
        text = format!("-----BEGIN OPENSSH PRIVATE KEY-----\n{text}\n-----END OPENSSH PRIVATE KEY-----");
    }
    text
}

fn ok_parsed(key: &PrivateKey, normalized: &str) -> Value {
    json!({
        "valid": true,
        "type": key.algorithm().as_str(),
        "normalizedKey": normalized,
        "publicKey": key.public_key().to_string(),
    })
}

fn passphrase_error() -> Value {
    json!({
        "valid": false,
        "error": "This key is encrypted with a passphrase. Please enter the correct passphrase.",
    })
}

/// Validate/parse a private key. Returns Electron's `parseKey` shape:
/// `{ valid, type?, normalizedKey?, publicKey?, error? }`.
pub fn parse_key(private_key_text: &str, passphrase: Option<&str>) -> Value {
    if private_key_text.trim().is_empty() {
        return json!({ "valid": false, "error": "Private key content cannot be empty" });
    }
    let normalized = normalize_key_text(private_key_text);

    // 1. PuTTY .ppk
    if normalized.starts_with("PuTTY-User-Key-File") {
        match PrivateKey::from_ppk(&normalized, passphrase.map(str::to_string)) {
            Ok(key) => return ok_parsed(&key, &normalized),
            Err(e) => {
                let m = e.to_string().to_lowercase();
                if m.contains("passphrase") || m.contains("decrypt") || m.contains("mac") {
                    return passphrase_error();
                }
                return json!({ "valid": false, "error": format!("Could not parse private key: {e}. Please ensure the full key including BEGIN/END lines is provided.") });
            }
        }
    }

    // 2. OpenSSH PEM (also handles encrypted keys via decrypt()).
    match PrivateKey::from_openssh(&normalized) {
        Ok(key) => {
            if key.is_encrypted() {
                match passphrase.filter(|p| !p.is_empty()) {
                    Some(pw) => match key.decrypt(pw) {
                        Ok(dec) => return ok_parsed(&dec, &normalized),
                        Err(_) => {
                            return json!({ "valid": false, "error": "Incorrect passphrase for this encrypted private key." });
                        }
                    },
                    None => return passphrase_error(),
                }
            }
            return ok_parsed(&key, &normalized);
        }
        Err(e) => {
            let m = e.to_string().to_lowercase();
            if m.contains("passphrase") || m.contains("encrypted") {
                return passphrase_error();
            }
            // Fall through to PKCS#1 / PKCS#8.
            let _ = e;
        }
    }

    // 3. PKCS#1 RSA PEM ("BEGIN RSA PRIVATE KEY") — encrypted PKCS#1 is
    //    not supported by the `rsa` crate's PEM parser; report clearly.
    if normalized.contains("BEGIN RSA PRIVATE KEY") {
        match parse_rsa_pkcs1(&normalized, passphrase) {
            Ok(key) => return ok_parsed(&key, &normalized),
            Err(err) => return json!({ "valid": false, "error": err }),
        }
    }

    // 4. PKCS#8 PEM ("BEGIN PRIVATE KEY"): RSA or Ed25519.
    if normalized.contains("BEGIN PRIVATE KEY") {
        match parse_pkcs8(&normalized, passphrase) {
            Ok(key) => return ok_parsed(&key, &normalized),
            Err(err) => return json!({ "valid": false, "error": err }),
        }
    }

    if normalized.contains("BEGIN EC PRIVATE KEY") {
        return json!({ "valid": false, "error": "SEC1 EC private keys are not supported by this build. Convert the key to OpenSSH format with: ssh-keygen -p -f <keyfile> -m PEM -N '' -P '<passphrase>' (or import the OpenSSH-format key)." });
    }

    json!({ "valid": false, "error": "Could not parse private key: unrecognized format. Please ensure the full key including BEGIN/END lines is provided." })
}

fn parse_rsa_pkcs1(pem: &str, passphrase: Option<&str>) -> Result<PrivateKey, String> {
    use rsa::pkcs1::DecodeRsaPrivateKey;
    if passphrase.filter(|p| !p.is_empty()).is_some() {
        return Err(
            "Encrypted PKCS#1 RSA keys are not supported. Convert the key to OpenSSH format with ssh-keygen."
                .to_string(),
        );
    }
    let rsa_key = rsa::PrivateKey::from_pkcs1_pem(pem)
        .map_err(|e| format!("Could not parse private key: {e}. Please ensure the full key including BEGIN/END lines is provided."))?;
    let kp = RsaKeypair::try_from(rsa_key)
        .map_err(|e| format!("Could not parse private key: {e}"))?;
    PrivateKey::new(KeypairData::from(kp), "imported-key")
        .map_err(|e| format!("Could not parse private key: {e}"))
}

fn parse_pkcs8(pem: &str, passphrase: Option<&str>) -> Result<PrivateKey, String> {
    if passphrase.filter(|p| !p.is_empty()).is_some() {
        return Err(
            "Encrypted PKCS#8 keys are not supported. Convert the key to OpenSSH format with ssh-keygen."
                .to_string(),
        );
    }
    // Try RSA first.
    {
        use rsa::pkcs8::DecodePrivateKey;
        if let Ok(rsa_key) = rsa::PrivateKey::from_pkcs8_pem(pem) {
            let kp = RsaKeypair::try_from(rsa_key)
                .map_err(|e| format!("Could not parse private key: {e}"))?;
            return PrivateKey::new(KeypairData::from(kp), "imported-key")
                .map_err(|e| format!("Could not parse private key: {e}"));
        }
    }
    // Then Ed25519.
    {
        use ed25519_dalek::pkcs8::DecodePrivateKey;
        if let Ok(signing) = ed25519_dalek::SigningKey::from_pkcs8_pem(pem) {
            let seed = signing.to_bytes();
            let kp = Ed25519Keypair::try_from(seed.as_slice())
                .map_err(|e| format!("Could not parse private key: {e}"))?;
            return PrivateKey::new(KeypairData::from(kp), "imported-key")
                .map_err(|e| format!("Could not parse private key: {e}"));
        }
    }
    Err("Could not parse private key: unsupported PKCS#8 key type (only RSA and Ed25519 are supported). Please ensure the full key including BEGIN/END lines is provided.".to_string())
}

/// Parse a private key for SSH authentication. Returns the ssh-key
/// PrivateKey (decrypted when a passphrase is supplied).
pub fn parse_key_for_auth(private_key_text: &str, passphrase: Option<&str>) -> Result<PrivateKey, String> {
    let v = parse_key(private_key_text, passphrase);
    if v.get("valid").and_then(|x| x.as_bool()) != Some(true) {
        return Err(v
            .get("error")
            .and_then(|x| x.as_str())
            .unwrap_or("Invalid private key")
            .to_string());
    }
    // Re-parse to get the (possibly decrypted) key object.
    let normalized = normalize_key_text(private_key_text);
    if normalized.starts_with("PuTTY-User-Key-File") {
        return PrivateKey::from_ppk(&normalized, passphrase.map(str::to_string))
            .map_err(|e| e.to_string());
    }
    if let Ok(key) = PrivateKey::from_openssh(&normalized) {
        if key.is_encrypted() {
            let pw = passphrase
                .filter(|p| !p.is_empty())
                .ok_or_else(|| "This key is encrypted with a passphrase.".to_string())?;
            return key.decrypt(pw).map_err(|_| {
                "Incorrect passphrase for this encrypted private key.".to_string()
            });
        }
        return Ok(key);
    }
    if normalized.contains("BEGIN RSA PRIVATE KEY") {
        return parse_rsa_pkcs1(&normalized, passphrase);
    }
    if normalized.contains("BEGIN PRIVATE KEY") {
        return parse_pkcs8(&normalized, passphrase);
    }
    Err("Invalid private key format".to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ed25519_generate_and_validate_roundtrip() {
        let g = generate_ed25519("test-key", None).unwrap();
        assert!(g.public_key.starts_with("ssh-ed25519 "));
        assert!(g.public_key.ends_with(" test-key"));
        assert!(g.private_key.contains("BEGIN OPENSSH PRIVATE KEY"));
        assert!(g.fingerprint.starts_with("SHA256:"));
        let v = parse_key(&g.private_key, None);
        assert_eq!(v["valid"], true);
        assert_eq!(v["type"], "ssh-ed25519");
        assert_eq!(v["publicKey"], g.public_key);
        // Known fingerprint vector (Node crypto, wire blob of this key):
        // ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl
        let pubkey = ssh_key::PublicKey::from_openssh(
            "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl",
        )
        .unwrap();
        assert_eq!(
            pubkey.fingerprint(HashAlg::Sha256).to_string(),
            "SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU"
        );
    }

    #[test]
    fn ed25519_passphrase_roundtrip() {
        let g = generate_ed25519("nexusssh-key", Some("s3cret")).unwrap();
        // OpenSSH encrypted keys carry the cipher name inside the base64
        // body, not as a plaintext header — verify encryption via the
        // parser instead of string-matching.
        assert!(ssh_key::PrivateKey::from_openssh(&g.private_key)
            .unwrap()
            .is_encrypted());
        assert_eq!(parse_key(&g.private_key, None)["valid"], false);
        assert_eq!(parse_key(&g.private_key, Some("wrong"))["valid"], false);
        let v = parse_key(&g.private_key, Some("s3cret"));
        assert_eq!(v["valid"], true);
        assert_eq!(v["publicKey"], g.public_key);
    }

    #[test]
    fn rsa_generate_and_validate() {
        let g = generate_rsa(2048, "rsa-test", None).unwrap();
        assert!(g.public_key.starts_with("ssh-rsa "));
        assert!(g.fingerprint.starts_with("SHA256:"));
        let v = parse_key(&g.private_key, None);
        assert_eq!(v["valid"], true);
        assert_eq!(v["type"], "ssh-rsa");
    }

    #[test]
    fn normalize_repairs_missing_headers() {
        let g = generate_ed25519("x", None).unwrap();
        let body: String = g
            .private_key
            .lines()
            .filter(|l| !l.starts_with("-----"))
            .collect::<Vec<_>>()
            .join("\n");
        let v = parse_key(&body, None);
        assert_eq!(v["valid"], true);
        assert_eq!(parse_key("not a key at all", None)["valid"], false);
        assert_eq!(parse_key("", None)["valid"], false);
    }
}
