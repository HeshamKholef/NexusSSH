// NexusSSH — SSH sessions + SFTP (Tauri equivalent of Electron's
// SshService.ts + SftpService.ts + sshIpc.ts + sftpIpc.ts).
//
// Transport: `russh` (pure-Rust async SSH) + `russh-sftp`. One russh
// `Handle` + one PTY shell channel per session, exactly like Electron's
// ssh2 `Client` + `shell()`; SFTP runs on a second channel with the
// `sftp` subsystem, like ssh2's `client.sftp()`.
// Behaviour preserved from Electron:
//  - `connect` returns immediately; progress/failure arrive as
//    `ssh:status` / `ssh:data` / `ssh:host-key-verify` events.
//  - PTY `xterm-256color`, default 80x24, resize via window-change.
//  - Host-key trust-on-first-use: unknown key → `ssh:host-key-verify`
//    event, connection blocks until `respond_host_key` answers; changed
//    key → same event with `isChanged: true` + `knownFingerprint`
//    (MITM warning). Trusted keys are stored in the `host_keys` table.
//    SHA-256 fingerprints, `SHA256:<base64-nopad>`.
//  - Friendly connection errors (ECONNREFUSED / ETIMEDOUT / ENOTFOUND /
//    auth failure) with the same wording as Electron.
//  - SFTP transfers report `sftp:transfer-progress` per chunk with
//    transferred/total/speed (bytes/s)/progress (0-100)/status.
//  - Connection history is recorded on successful connect.
// Auth: password, key (OpenSSH/PPK/PKCS#1/PKCS#8 via keys.rs), or agent
// (SSH_AUTH_SOCK via russh's AgentClient). Electron's `agent` authType
// had no explicit handling in ssh2 and effectively fell through; here it
// genuinely tries the agent and reports a clear error when none is
// available.

use crate::commands::{ConnectSshOpts, ConnectionHistoryItem, SftpFileItem};
use crate::db::{Db, HostKeyRow, new_id, now_iso};
use crate::keys::parse_key_for_auth;
use russh::client::{self, Config, Handle};
use russh::keys::agent::client::AgentClient;
use russh::keys::PrivateKeyWithHashAlg;
use russh::{ChannelMsg, Disconnect};
use russh_sftp::client::SftpSession;
use serde::Serialize;
use serde_json::Value;
use ssh_key::{Algorithm, HashAlg};
use std::collections::HashMap;
use std::sync::Arc;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::sync::{Mutex as AsyncMutex, oneshot};

// -- event payloads (exact shapes from COMMANDS.md) ------------------------

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SshStatusPayload {
    pub session_id: String,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SshDataPayload {
    pub session_id: String,
    pub data: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HostKeyVerifyPayload {
    pub verification_id: String,
    pub session_id: String,
    pub hostname: String,
    pub port: u16,
    pub algorithm: String,
    pub fingerprint: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub is_changed: Option<bool>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub known_fingerprint: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TransferProgressPayload {
    pub transfer_id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub transferred: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub total: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub speed: Option<u64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub progress: Option<u64>,
    pub status: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

fn emit<T: Serialize + Clone>(app: &AppHandle, event: &str, payload: T) {
    let _ = app.emit(event, payload);
}

fn friendly_error(err: &str, hostname: &str, port: u16) -> String {
    let lower = err.to_lowercase();
    if lower.contains("connection refused") {
        format!(
            "Connection refused by {hostname}:{port}. The server is offline or SSH service is not running on port {port}."
        )
    } else if lower.contains("timed out")
        || lower.contains("elapsed")
        || lower.contains("deadline")
    {
        format!(
            "Connection to {hostname}:{port} timed out. Check firewall settings or network connectivity."
        )
    } else if lower.contains("failed to lookup")
        || lower.contains("dns")
        || lower.contains("name or service not known")
        || lower.contains("temporary failure in name resolution")
        || lower.contains("nodename nor servname")
    {
        format!("Could not resolve hostname \"{hostname}\". Please verify DNS and host address.")
    } else if lower.contains("authentication failed")
        || lower.contains("all configured authentication")
        || lower.contains("unable to authenticate")
        || lower.contains("no authentication methods")
        || lower.contains("auth failure")
    {
        format!(
            "Authentication failed for user on {hostname}:{port}. Please check username, password, or SSH key."
        )
    } else if lower.contains("host key") || lower.contains("key rejected") {
        format!(
            "Host key verification failed for {hostname}:{port}. The host key was rejected or could not be verified."
        )
    } else if lower.contains("passphrase") || lower.contains("bad decrypt") {
        "Incorrect passphrase for the SSH key.".to_string()
    } else {
        format!("Connection error: {err}")
    }
}

// -- resolved connect options (secrets already resolved by the command) ----

#[derive(Debug, Clone)]
pub struct ResolvedConnectOpts {
    pub session_id: String,
    pub server_id: Option<String>,
    pub server_name: String,
    pub hostname: String,
    pub port: u16,
    pub username: String,
    pub auth_type: String,
    pub password: Option<String>,
    pub private_key: Option<String>,
    pub passphrase: Option<String>,
    pub cols: u16,
    pub rows: u16,
    pub keepalive_secs: u64,
}

impl From<&ConnectSshOpts> for ResolvedConnectOpts {
    fn from(o: &ConnectSshOpts) -> Self {
        Self {
            session_id: o.session_id.clone(),
            server_id: o.server_id.clone(),
            server_name: o
                .server_name
                .clone()
                .unwrap_or_else(|| o.hostname.clone()),
            hostname: o.hostname.clone(),
            port: if o.port == 0 { 22 } else { o.port },
            username: o.username.clone(),
            auth_type: o.auth_type.clone(),
            password: o.password.clone(),
            private_key: o.private_key.clone(),
            passphrase: o.passphrase.clone(),
            cols: if o.cols == 0 { 80 } else { o.cols },
            rows: if o.rows == 0 { 24 } else { o.rows },
            keepalive_secs: o.keepalive_interval.unwrap_or(30) as u64,
        }
    }
}

// -- host-key gate ----------------------------------------------------------

struct HostKeyGate {
    app: AppHandle,
    db: Arc<std::sync::Mutex<Db>>,
    pending: Arc<AsyncMutex<HashMap<String, oneshot::Sender<bool>>>>,
    session_id: String,
    hostname: String,
    port: u16,
}

impl HostKeyGate {
    async fn verify(&self, key: &russh::keys::PublicKeyOrCertificate) -> bool {
        let (algorithm, fingerprint) = match key {
            russh::keys::PublicKeyOrCertificate::PublicKey { key, .. } => (
                key.algorithm().as_str().to_string(),
                key.fingerprint(HashAlg::Sha256).to_string(),
            ),
            russh::keys::PublicKeyOrCertificate::Certificate(cert) => {
                let pk = ssh_key::PublicKey::new(cert.public_key().clone(), "");
                (
                    pk.algorithm().as_str().to_string(),
                    pk.fingerprint(HashAlg::Sha256).to_string(),
                )
            }
        };

        let existing = {
            let db = self.db.lock().unwrap();
            db.get_host_key(&self.hostname, self.port).ok().flatten()
        };

        match existing {
            Some(row) if row.fingerprint == fingerprint => {
                // Known host key: refresh last-seen and accept.
                let mut updated = row;
                updated.last_seen_at = now_iso();
                if let Ok(db) = self.db.lock() {
                    let _ = db.save_host_key(&updated);
                }
                true
            }
            Some(row) => {
                // Changed host key — MITM warning path.
                self.ask_user(&algorithm, &fingerprint, true, Some(row.fingerprint.clone()))
                    .await
                    .map(|trusted| {
                        if trusted {
                            let hk = HostKeyRow {
                                id: row.id,
                                hostname: self.hostname.clone(),
                                port: self.port,
                                algorithm,
                                fingerprint,
                                trusted_at: now_iso(),
                                last_seen_at: now_iso(),
                            };
                            if let Ok(db) = self.db.lock() {
                                let _ = db.save_host_key(&hk);
                            }
                        }
                        trusted
                    })
                    .unwrap_or(false)
            }
            None => self
                .ask_user(&algorithm, &fingerprint, false, None)
                .await
                .map(|trusted| {
                    if trusted {
                        let hk = HostKeyRow {
                            id: new_id("hk"),
                            hostname: self.hostname.clone(),
                            port: self.port,
                            algorithm,
                            fingerprint,
                            trusted_at: now_iso(),
                            last_seen_at: now_iso(),
                        };
                        if let Ok(db) = self.db.lock() {
                            let _ = db.save_host_key(&hk);
                        }
                    }
                    trusted
                })
                .unwrap_or(false),
        }
    }

    /// Emit the prompt and wait for `respond_host_key`. Returns None when
    /// the waiter went away (session closed).
    async fn ask_user(
        &self,
        algorithm: &str,
        fingerprint: &str,
        is_changed: bool,
        known_fingerprint: Option<String>,
    ) -> Option<bool> {
        let verification_id = new_id("v");
        let (tx, rx) = oneshot::channel::<bool>();
        {
            let mut pending = self.pending.lock().await;
            pending.insert(verification_id.clone(), tx);
        }
        emit(
            &self.app,
            "ssh:host-key-verify",
            HostKeyVerifyPayload {
                verification_id: verification_id.clone(),
                session_id: self.session_id.clone(),
                hostname: self.hostname.clone(),
                port: self.port,
                algorithm: algorithm.to_string(),
                fingerprint: fingerprint.to_string(),
                is_changed: if is_changed { Some(true) } else { None },
                known_fingerprint,
            },
        );
        let result = rx.await.ok();
        // If the user never answered and the session was dropped, the
        // entry may linger; make sure it is gone.
        {
            let mut pending = self.pending.lock().await;
            pending.remove(&verification_id);
        }
        result
    }
}

struct ClientHandler {
    gate: Arc<HostKeyGate>,
}

impl client::Handler for ClientHandler {
    type Error = russh::Error;

    async fn check_server_key(
        &mut self,
        server_public_key: &russh::keys::PublicKeyOrCertificate,
    ) -> Result<bool, Self::Error> {
        Ok(self.gate.verify(server_public_key).await)
    }
}

// -- sessions ---------------------------------------------------------------

pub struct Session {
    #[allow(dead_code)]
    id: String,
    #[allow(dead_code)]
    server_id: Option<String>,
    #[allow(dead_code)]
    server_name: String,
    #[allow(dead_code)]
    hostname: String,
    #[allow(dead_code)]
    port: u16,
    #[allow(dead_code)]
    username: String,
    handle: AsyncMutex<Option<Handle<ClientHandler>>>,
    writer: AsyncMutex<Option<russh::ChannelWriteHalf<client::Msg>>>,
    sftp: AsyncMutex<Option<Arc<SftpSession>>>,
}

pub struct SshManager {
    app: AppHandle,
    db: Arc<std::sync::Mutex<Db>>,
    sessions: AsyncMutex<HashMap<String, Arc<Session>>>,
    pending: Arc<AsyncMutex<HashMap<String, oneshot::Sender<bool>>>>,
}

impl SshManager {
    pub fn new(app: AppHandle, db: Arc<std::sync::Mutex<Db>>) -> Self {
        Self {
            app,
            db,
            sessions: AsyncMutex::new(HashMap::new()),
            pending: Arc::new(AsyncMutex::new(HashMap::new())),
        }
    }

    fn emit_status(&self, session_id: &str, status: &str, error: Option<String>) {
        emit(
            &self.app,
            "ssh:status",
            SshStatusPayload {
                session_id: session_id.to_string(),
                status: status.to_string(),
                error,
            },
        );
    }

    /// Start a connection in the background; returns immediately.
    pub async fn connect(self: &Arc<Self>, opts: ResolvedConnectOpts) -> Result<(), String> {
        let session = Arc::new(Session {
            id: opts.session_id.clone(),
            server_id: opts.server_id.clone(),
            server_name: opts.server_name.clone(),
            hostname: opts.hostname.clone(),
            port: opts.port,
            username: opts.username.clone(),
            handle: AsyncMutex::new(None),
            writer: AsyncMutex::new(None),
            sftp: AsyncMutex::new(None),
        });
        {
            let mut sessions = self.sessions.lock().await;
            sessions.insert(opts.session_id.clone(), session.clone());
        }
        let manager = Arc::clone(self);
        tauri::async_runtime::spawn(async move {
            manager.run_connect(session, opts).await;
        });
        Ok(())
    }

    async fn run_connect(self: &Arc<Self>, session: Arc<Session>, opts: ResolvedConnectOpts) {
        let session_id = opts.session_id.clone();
        self.emit_status(&session_id, "connecting", None);

        let gate = Arc::new(HostKeyGate {
            app: self.app.clone(),
            db: Arc::clone(&self.db),
            pending: Arc::clone(&self.pending),
            session_id: session_id.clone(),
            hostname: opts.hostname.clone(),
            port: opts.port,
        });
        let keepalive = if opts.keepalive_secs == 0 {
            30
        } else {
            opts.keepalive_secs
        };
        let config = Arc::new(Config {
            keepalive_interval: Some(Duration::from_secs(keepalive)),
            ..Default::default()
        });
        let handler = ClientHandler { gate };

        let connect_result = tokio::time::timeout(
            Duration::from_secs(20),
            client::connect(config, (opts.hostname.as_str(), opts.port), handler),
        )
        .await;
        let mut handle = match connect_result {
            Ok(Ok(h)) => h,
            Ok(Err(e)) => {
                let msg = friendly_error(&e.to_string(), &opts.hostname, opts.port);
                self.emit_status(&session_id, "error", Some(msg));
                self.remove_session(&session_id).await;
                return;
            }
            Err(_) => {
                let msg = friendly_error("timed out", &opts.hostname, opts.port);
                self.emit_status(&session_id, "error", Some(msg));
                self.remove_session(&session_id).await;
                return;
            }
        };

        // -- authentication --
        let auth_result: Result<(), String> = async {
            match opts.auth_type.as_str() {
                "password" => {
                    let pw = opts.password.clone().unwrap_or_default();
                    match handle
                        .authenticate_password(&opts.username, pw)
                        .await
                    {
                        Ok(r) if r.success() => Ok(()),
                        Ok(_) => Err("All configured authentication methods failed".to_string()),
                        Err(e) => Err(e.to_string()),
                    }
                }
                "key" => {
                    let Some(pk_text) = opts.private_key.clone() else {
                        return Err("No private key available for key authentication".to_string());
                    };
                    let key = parse_key_for_auth(&pk_text, opts.passphrase.as_deref())?;
                    let hash_alg = if matches!(key.algorithm(), Algorithm::Rsa { .. }) {
                        Some(HashAlg::Sha256)
                    } else {
                        None
                    };
                    let key_with_hash =
                        PrivateKeyWithHashAlg::new(Arc::new(key), hash_alg);
                    match handle
                        .authenticate_publickey(&opts.username, key_with_hash)
                        .await
                    {
                        Ok(r) if r.success() => Ok(()),
                        Ok(_) => Err("All configured authentication methods failed".to_string()),
                        Err(e) => Err(e.to_string()),
                    }
                }
                "agent" => {
                    // russh's `AgentClient::connect_env()` only exists on Unix
                    // (it reads SSH_AUTH_SOCK). On Windows the OpenSSH agent
                    // is reached via its named pipe instead.
                    #[cfg(unix)]
                    let mut agent = AgentClient::connect_env().await.map_err(|_| {
                        "SSH agent not available. Start ssh-agent and add a key, or use password / key authentication."
                            .to_string()
                    })?;
                    #[cfg(windows)]
                    let mut agent = {
                        use tokio::net::windows::named_pipe::ClientOptions;
                        let stream = ClientOptions::new()
                            .open(r"\\.\pipe\openssh-ssh-agent")
                            .map_err(|_| {
                                "SSH agent not available. Start the OpenSSH Authentication Agent service and add a key, or use password / key authentication."
                                    .to_string()
                            })?;
                        AgentClient::connect(stream)
                    };
                    let identities = agent.request_identities().await.map_err(|e| e.to_string())?;
                    if identities.is_empty() {
                        return Err(
                            "SSH agent holds no identities. Add a key with ssh-add."
                                .to_string(),
                        );
                    }
                    let mut last_err = String::new();
                    for id in &identities {
                        match handle
                            .authenticate_publickey_with(
                                &opts.username,
                                id.public_key().into_owned(),
                                None,
                                &mut agent,
                            )
                            .await
                        {
                            Ok(r) if r.success() => return Ok(()),
                            Ok(_) => {
                                last_err = "All configured authentication methods failed".to_string();
                            }
                            Err(e) => last_err = e.to_string(),
                        }
                    }
                    Err(if last_err.is_empty() {
                        "All configured authentication methods failed".to_string()
                    } else {
                        last_err
                    })
                }
                other => Err(format!("Unsupported auth type: {other}")),
            }
        }
        .await;
        if let Err(e) = auth_result {
            let msg = friendly_error(&e, &opts.hostname, opts.port);
            self.emit_status(&session_id, "error", Some(msg));
            let _ = handle
                .disconnect(Disconnect::ByApplication, "", "")
                .await;
            self.remove_session(&session_id).await;
            return;
        }

        // -- record history (Electron parity) --
        {
            if let Ok(db) = self.db.lock() {
                let _ = db.add_connection_history(&ConnectionHistoryItem {
                    id: new_id("hist"),
                    server_id: opts.server_id.clone(),
                    server_name: opts.server_name.clone(),
                    hostname: opts.hostname.clone(),
                    port: opts.port,
                    username: opts.username.clone(),
                    connected_at: now_iso(),
                });
            }
        }

        // -- open interactive shell --
        let channel = match handle.channel_open_session().await {
            Ok(c) => c,
            Err(e) => {
                let msg = format!("Failed to open interactive shell channel: {e}");
                self.emit_status(&session_id, "error", Some(msg));
                let _ = handle.disconnect(Disconnect::ByApplication, "", "").await;
                self.remove_session(&session_id).await;
                return;
            }
        };
        let (mut reader, writer) = channel.split();
        if let Err(e) = writer
            .request_pty(true, "xterm-256color", opts.cols as u32, opts.rows as u32, 0, 0, &[])
            .await
        {
            let msg = format!("Failed to request PTY: {e}");
            self.emit_status(&session_id, "error", Some(msg));
            let _ = handle.disconnect(Disconnect::ByApplication, "", "").await;
            self.remove_session(&session_id).await;
            return;
        }
        if let Err(e) = writer.request_shell(true).await {
            let msg = format!("Failed to open interactive shell channel: {e}");
            self.emit_status(&session_id, "error", Some(msg));
            let _ = handle.disconnect(Disconnect::ByApplication, "", "").await;
            self.remove_session(&session_id).await;
            return;
        }

        {
            let mut w = session.writer.lock().await;
            *w = Some(writer);
        }
        {
            let mut h = session.handle.lock().await;
            *h = Some(handle);
        }
        self.emit_status(&session_id, "connected", None);

        // -- reader task: PTY output -> ssh:data --
        let manager = Arc::clone(self);
        let app = self.app.clone();
        let sid = session_id.clone();
        let session_for_reader = Arc::clone(&session);
        tauri::async_runtime::spawn(async move {
            loop {
                match reader.wait().await {
                    Some(ChannelMsg::Data { data }) => {
                        emit(
                            &app,
                            "ssh:data",
                            SshDataPayload {
                                session_id: sid.clone(),
                                data: String::from_utf8_lossy(&data).into_owned(),
                            },
                        );
                    }
                    Some(ChannelMsg::ExtendedData { data, .. }) => {
                        emit(
                            &app,
                            "ssh:data",
                            SshDataPayload {
                                session_id: sid.clone(),
                                data: String::from_utf8_lossy(&data).into_owned(),
                            },
                        );
                    }
                    Some(ChannelMsg::Eof) | Some(ChannelMsg::Close) | None => break,
                    _ => {}
                }
            }
            drop(session_for_reader);
            manager.cleanup_session(&sid).await;
        });
    }

    async fn remove_session(&self, session_id: &str) {
        let mut sessions = self.sessions.lock().await;
        sessions.remove(session_id);
    }

    /// Remove the session, disconnect the handle and emit `disconnected`.
    /// No-op when the session is already gone.
    async fn cleanup_session(&self, session_id: &str) {
        let session = {
            let mut sessions = self.sessions.lock().await;
            sessions.remove(session_id)
        };
        if let Some(session) = session {
            if let Some(handle) = session.handle.lock().await.take() {
                let _ = handle.disconnect(Disconnect::ByApplication, "", "").await;
            }
            self.emit_status(session_id, "disconnected", None);
        }
    }

    pub async fn disconnect(&self, session_id: &str) -> bool {
        let session = {
            let sessions = self.sessions.lock().await;
            sessions.get(session_id).cloned()
        };
        if let Some(session) = session {
            if let Some(writer) = session.writer.lock().await.take() {
                let _ = writer.eof().await;
                let _ = writer.close().await;
            }
        }
        self.cleanup_session(session_id).await;
        true
    }

    pub async fn write(&self, session_id: &str, data: &str) -> Result<(), String> {
        let session = {
            let sessions = self.sessions.lock().await;
            sessions.get(session_id).cloned()
        };
        let Some(session) = session else {
            return Ok(());
        };
        let mut writer = session.writer.lock().await;
        if let Some(w) = writer.as_mut() {
            w.data(data.as_bytes())
                .await
                .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub async fn resize(&self, session_id: &str, cols: u16, rows: u16) -> Result<(), String> {
        let session = {
            let sessions = self.sessions.lock().await;
            sessions.get(session_id).cloned()
        };
        let Some(session) = session else {
            return Ok(());
        };
        let mut writer = session.writer.lock().await;
        if let Some(w) = writer.as_mut() {
            w.window_change(cols as u32, rows as u32, 0, 0)
                .await
                .map_err(|e| e.to_string())?;
        }
        Ok(())
    }

    pub async fn respond_host_key(&self, verification_id: &str, trust: bool) {
        let sender = {
            let mut pending = self.pending.lock().await;
            pending.remove(verification_id)
        };
        if let Some(tx) = sender {
            let _ = tx.send(trust);
        }
    }

    async fn get_session_async(&self, session_id: &str) -> Option<Arc<Session>> {
        let sessions = self.sessions.lock().await;
        sessions.get(session_id).cloned()
    }

    // -- SFTP ---------------------------------------------------------------

    async fn get_sftp(&self, session_id: &str) -> Result<Arc<SftpSession>, String> {
        let session = self
            .get_session_async(session_id)
            .await
            .ok_or_else(|| "SSH session is not connected".to_string())?;
        {
            let sftp = session.sftp.lock().await;
            if let Some(s) = sftp.as_ref() {
                return Ok(Arc::clone(s));
            }
        }
        // russh's Handle is not Clone: hold the session's handle lock
        // while opening the SFTP channel (brief; disconnect waits on it).
        let sftp = {
            let mut guard = session.handle.lock().await;
            let handle = guard
                .as_mut()
                .ok_or_else(|| "SSH session is not connected".to_string())?;
            let channel = handle
                .channel_open_session()
                .await
                .map_err(|e| e.to_string())?;
            channel
                .request_subsystem(true, "sftp")
                .await
                .map_err(|e| e.to_string())?;
            let stream = channel.into_stream();
            SftpSession::new(stream).await.map_err(|e| e.to_string())?
        };
        let sftp = Arc::new(sftp);
        {
            let mut slot = session.sftp.lock().await;
            *slot = Some(Arc::clone(&sftp));
        }
        Ok(sftp)
    }

    pub async fn list_remote(
        &self,
        session_id: &str,
        remote_path: &str,
    ) -> Result<Vec<SftpFileItem>, String> {
        let sftp = self.get_sftp(session_id).await?;
        let target = if remote_path.is_empty() { "." } else { remote_path };
        let entries = sftp
            .read_dir(target)
            .await
            .map_err(|e| e.to_string())?;
        let mut items: Vec<SftpFileItem> = entries
            .map(|entry| {
                let meta = entry.metadata();
                SftpFileItem {
                    name: entry.file_name().to_string(),
                    path: entry.path().to_string(),
                    size: meta.size.unwrap_or(0),
                    is_directory: meta.file_type().is_dir(),
                    mtime: meta.mtime.unwrap_or(0) as i64 * 1000,
                    permissions: Some(format!("{:o}", meta.permissions.unwrap_or(0) & 0o777)),
                    owner: meta.uid.map(Value::from),
                    group: meta.gid.map(Value::from),
                }
            })
            .collect();
        sort_sftp_items(&mut items);
        Ok(items)
    }

    pub async fn mkdir_remote(&self, session_id: &str, remote_path: &str) -> Result<(), String> {
        let sftp = self.get_sftp(session_id).await?;
        sftp.create_dir(remote_path)
            .await
            .map_err(|e| e.to_string())
    }

    pub async fn rename_remote(
        &self,
        session_id: &str,
        old_path: &str,
        new_path: &str,
    ) -> Result<(), String> {
        let sftp = self.get_sftp(session_id).await?;
        sftp.rename(old_path, new_path)
            .await
            .map_err(|e| e.to_string())
    }

    pub async fn delete_remote(
        &self,
        session_id: &str,
        remote_path: &str,
        is_directory: bool,
    ) -> Result<(), String> {
        let sftp = self.get_sftp(session_id).await?;
        if is_directory {
            sftp.remove_dir(remote_path).await.map_err(|e| e.to_string())
        } else {
            sftp.remove_file(remote_path)
                .await
                .map_err(|e| e.to_string())
        }
    }

    pub async fn upload_sftp(
        &self,
        transfer_id: &str,
        session_id: &str,
        local_path: &str,
        remote_path: &str,
    ) -> Result<(), String> {
        let sftp = self.get_sftp(session_id).await?;
        let total = tokio::fs::metadata(local_path)
            .await
            .map_err(|e| e.to_string())?
            .len();
        let result = self
            .upload_inner(transfer_id, &sftp, local_path, remote_path, total)
            .await;
        match result {
            Ok(()) => {
                emit(
                    &self.app,
                    "sftp:transfer-progress",
                    TransferProgressPayload {
                        transfer_id: transfer_id.to_string(),
                        transferred: Some(total),
                        total: Some(total),
                        speed: Some(0),
                        progress: Some(100),
                        status: "completed".to_string(),
                        error: None,
                    },
                );
                Ok(())
            }
            Err(e) => {
                emit(
                    &self.app,
                    "sftp:transfer-progress",
                    TransferProgressPayload {
                        transfer_id: transfer_id.to_string(),
                        transferred: None,
                        total: Some(total),
                        speed: None,
                        progress: None,
                        status: "failed".to_string(),
                        error: Some(e.clone()),
                    },
                );
                Err(e)
            }
        }
    }

    async fn upload_inner(
        &self,
        transfer_id: &str,
        sftp: &SftpSession,
        local_path: &str,
        remote_path: &str,
        total: u64,
    ) -> Result<(), String> {
        let mut remote = sftp.create(remote_path).await.map_err(|e| e.to_string())?;
        let mut local = tokio::fs::File::open(local_path)
            .await
            .map_err(|e| e.to_string())?;
        let mut buf = vec![0u8; 32 * 1024];
        let mut transferred: u64 = 0;
        let mut last_time = Instant::now();
        let mut last_transferred: u64 = 0;
        let mut speed: u64 = 0;
        loop {
            let n = local.read(&mut buf).await.map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            remote
                .write_all(&buf[..n])
                .await
                .map_err(|e| e.to_string())?;
            transferred += n as u64;
            let elapsed = last_time.elapsed().as_secs_f64();
            if elapsed >= 0.5 {
                speed = ((transferred - last_transferred) as f64 / elapsed) as u64;
                last_time = Instant::now();
                last_transferred = transferred;
            }
            let progress = if total > 0 {
                (transferred * 100 / total) as u64
            } else {
                0
            };
            emit(
                &self.app,
                "sftp:transfer-progress",
                TransferProgressPayload {
                    transfer_id: transfer_id.to_string(),
                    transferred: Some(transferred),
                    total: Some(total),
                    speed: Some(speed),
                    progress: Some(progress),
                    status: "transferring".to_string(),
                    error: None,
                },
            );
        }
        let _ = remote.close().await;
        Ok(())
    }

    pub async fn download_sftp(
        &self,
        transfer_id: &str,
        session_id: &str,
        remote_path: &str,
        local_path: &str,
    ) -> Result<(), String> {
        let sftp = self.get_sftp(session_id).await?;
        let total = sftp
            .metadata(remote_path)
            .await
            .map_err(|e| e.to_string())?
            .size
            .unwrap_or(0);
        let result = self
            .download_inner(transfer_id, &sftp, remote_path, local_path, total)
            .await;
        match result {
            Ok(()) => {
                emit(
                    &self.app,
                    "sftp:transfer-progress",
                    TransferProgressPayload {
                        transfer_id: transfer_id.to_string(),
                        transferred: Some(total),
                        total: Some(total),
                        speed: Some(0),
                        progress: Some(100),
                        status: "completed".to_string(),
                        error: None,
                    },
                );
                Ok(())
            }
            Err(e) => {
                emit(
                    &self.app,
                    "sftp:transfer-progress",
                    TransferProgressPayload {
                        transfer_id: transfer_id.to_string(),
                        transferred: None,
                        total: Some(total),
                        speed: None,
                        progress: None,
                        status: "failed".to_string(),
                        error: Some(e.clone()),
                    },
                );
                Err(e)
            }
        }
    }

    async fn download_inner(
        &self,
        transfer_id: &str,
        sftp: &SftpSession,
        remote_path: &str,
        local_path: &str,
        total: u64,
    ) -> Result<(), String> {
        let mut remote = sftp.open(remote_path).await.map_err(|e| e.to_string())?;
        let mut local = tokio::fs::File::create(local_path)
            .await
            .map_err(|e| e.to_string())?;
        let mut buf = vec![0u8; 32 * 1024];
        let mut transferred: u64 = 0;
        let mut last_time = Instant::now();
        let mut last_transferred: u64 = 0;
        let mut speed: u64 = 0;
        loop {
            let n = remote.read(&mut buf).await.map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            local
                .write_all(&buf[..n])
                .await
                .map_err(|e| e.to_string())?;
            transferred += n as u64;
            let elapsed = last_time.elapsed().as_secs_f64();
            if elapsed >= 0.5 {
                speed = ((transferred - last_transferred) as f64 / elapsed) as u64;
                last_time = Instant::now();
                last_transferred = transferred;
            }
            let progress = if total > 0 {
                (transferred * 100 / total) as u64
            } else {
                0
            };
            emit(
                &self.app,
                "sftp:transfer-progress",
                TransferProgressPayload {
                    transfer_id: transfer_id.to_string(),
                    transferred: Some(transferred),
                    total: Some(total),
                    speed: Some(speed),
                    progress: Some(progress),
                    status: "transferring".to_string(),
                    error: None,
                },
            );
        }
        let _ = remote.close().await;
        Ok(())
    }
}

fn sort_sftp_items(items: &mut [SftpFileItem]) {
    items.sort_by(|a, b| {
        if a.is_directory && !b.is_directory {
            std::cmp::Ordering::Less
        } else if !a.is_directory && b.is_directory {
            std::cmp::Ordering::Greater
        } else {
            a.name.to_lowercase().cmp(&b.name.to_lowercase())
        }
    });
}

// -- local filesystem (Electron's SftpService local helpers) ---------------

pub fn list_local_files(local_path: &str) -> Result<Vec<SftpFileItem>, String> {
    let resolved = if local_path.is_empty() {
        dirs::home_dir().ok_or("Could not determine home directory")?
    } else {
        std::path::PathBuf::from(local_path)
    };
    let entries = std::fs::read_dir(&resolved).map_err(|e| e.to_string())?;
    let mut items = Vec::new();
    for entry in entries.flatten() {
        let Ok(meta) = entry.metadata() else {
            continue; // skip unreadable files, like Electron
        };
        let mtime = meta
            .modified()
            .ok()
            .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
            .map(|d| d.as_millis() as i64)
            .unwrap_or(0);
        #[cfg(unix)]
        let permissions = {
            use std::os::unix::fs::PermissionsExt;
            Some(format!("{:o}", meta.permissions().mode() & 0o777))
        };
        #[cfg(not(unix))]
        let permissions = None;
        items.push(SftpFileItem {
            name: entry.file_name().to_string_lossy().into_owned(),
            path: entry.path().to_string_lossy().into_owned(),
            size: meta.len(),
            is_directory: meta.is_dir(),
            mtime,
            permissions,
            owner: None,
            group: None,
        });
    }
    sort_sftp_items(&mut items);
    Ok(items)
}

pub fn mkdir_local(dir_path: &str) -> Result<(), String> {
    let path = std::path::Path::new(dir_path);
    if !path.exists() {
        std::fs::create_dir_all(path).map_err(|e| e.to_string())?;
    }
    Ok(())
}

pub fn rename_local(old_path: &str, new_path: &str) -> Result<(), String> {
    std::fs::rename(old_path, new_path).map_err(|e| e.to_string())
}

pub fn delete_local(target_path: &str, is_directory: bool) -> Result<(), String> {
    if is_directory {
        std::fs::remove_dir_all(target_path).map_err(|e| e.to_string())
    } else {
        std::fs::remove_file(target_path).map_err(|e| e.to_string())
    }
}

pub fn default_paths() -> (String, String) {
    let home = dirs::home_dir()
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_default();
    let downloads = dirs::download_dir()
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_else(|| format!("{home}/Downloads"));
    (home, downloads)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn local_fs_roundtrip() {
        let dir = std::env::temp_dir().join(format!("nexusssh-test-{}", new_id("t")));
        std::fs::create_dir_all(&dir).unwrap();
        std::fs::write(dir.join("a.txt"), b"hello").unwrap();
        std::fs::create_dir(dir.join("sub")).unwrap();
        let items = list_local_files(dir.to_str().unwrap()).unwrap();
        assert_eq!(items.len(), 2);
        assert!(items[0].is_directory); // dirs first
        assert_eq!(items[0].name, "sub");
        assert_eq!(items[1].name, "a.txt");
        assert_eq!(items[1].size, 5);
        mkdir_local(dir.join("sub2").to_str().unwrap()).unwrap();
        rename_local(
            dir.join("a.txt").to_str().unwrap(),
            dir.join("b.txt").to_str().unwrap(),
        )
        .unwrap();
        delete_local(dir.join("b.txt").to_str().unwrap(), false).unwrap();
        delete_local(dir.join("sub").to_str().unwrap(), true).unwrap();
        assert!(!dir.join("b.txt").exists());
        std::fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn friendly_errors() {
        assert!(friendly_error("Connection refused (os error 111)", "h", 22).contains("Connection refused by h:22"));
        assert!(friendly_error("failed to lookup address information", "h", 22).contains("Could not resolve"));
        assert!(friendly_error("All configured authentication methods failed", "h", 22).contains("Authentication failed"));
    }

    /// Live handshake test against the local sshd (ZueS :22). Requires
    /// NEXUSSSH_LIVE_SSH_TEST=1; skipped otherwise (no network side
    /// effects, no credentials needed — wrong password must fail auth).
    #[tokio::test]
    async fn live_handshake_rejects_wrong_password() {
        if std::env::var("NEXUSSSH_LIVE_SSH_TEST").is_err() {
            return;
        }
        struct AcceptAll;
        impl client::Handler for AcceptAll {
            type Error = russh::Error;
            async fn check_server_key(
                &mut self,
                _k: &russh::keys::PublicKeyOrCertificate,
            ) -> Result<bool, Self::Error> {
                Ok(true)
            }
        }
        let config = Arc::new(Config::default());
        let mut handle = client::connect(config, ("127.0.0.1", 22u16), AcceptAll)
            .await
            .expect("TCP + handshake to local sshd");
        let r = handle
            .authenticate_password("hkmedia", "definitely-wrong-password")
            .await
            .expect("auth round-trip");
        assert!(!r.success(), "wrong password must not authenticate");
        let _ = handle.disconnect(Disconnect::ByApplication, "", "").await;
    }

    /// Live TCP-refused path (nothing listens on 59999).
    #[tokio::test]
    async fn live_connection_refused() {
        if std::env::var("NEXUSSSH_LIVE_SSH_TEST").is_err() {
            return;
        }
        struct AcceptAll;
        impl client::Handler for AcceptAll {
            type Error = russh::Error;
            async fn check_server_key(
                &mut self,
                _k: &russh::keys::PublicKeyOrCertificate,
            ) -> Result<bool, Self::Error> {
                Ok(true)
            }
        }
        let config = Arc::new(Config::default());
        match client::connect(config, ("127.0.0.1", 59999u16), AcceptAll).await {
            Ok(_) => panic!("connect to closed port 59999 must fail"),
            Err(err) => {
                assert!(
                    friendly_error(&err.to_string(), "127.0.0.1", 59999)
                        .contains("Connection refused"),
                    "err was: {err}"
                );
            }
        }
    }
}
