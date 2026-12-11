// NexusSSH — Tauri IPC command contract (Rust side).
//
// Implements every command in src-tauri/COMMANDS.md, derived 1:1 from the
// Electron preload surface (`window.electronAPI`) and the six IPC modules
// in electron/ipc/. Window controls + shell:openExternal were already
// implemented; this file now wires the remaining 45 commands to the real
// services in db.rs / secure.rs / auth.rs / keys.rs / backup.rs / ssh.rs.
//
// Conventions (unchanged from the scaffold):
// - Command names are snake_case; the TS layer maps them to the camelCase
//   method names the React code already uses.
// - Every command returns Result<T, String>; Err(String) surfaces to the
//   frontend as a rejected invoke() promise, matching Electron's
//   ipcRenderer.invoke rejection behaviour.
// - Fire-and-forget Electron sends (ssh:write, ssh:resize,
//   ssh:host-key-response, window:*) are invoke() commands here that
//   return Ok(()) — the TS layer awaits them the same way.
// - Events the backend emits to the frontend (replacing Electron's
//   webContents.send): "ssh:data", "ssh:status", "ssh:host-key-verify",
//   "sftp:transfer-progress". Emitted with app.emit(...); the TS layer
//   subscribes with listen().

use crate::auth;
use crate::backup;
use crate::db::{Db, now_iso};
use crate::keys;
use crate::ssh::{self, ResolvedConnectOpts};
use crate::state::AppState;
use serde::{Deserialize, Serialize};
use serde_json::{Value, json};
use std::sync::MutexGuard;
use tauri::{AppHandle, State, Window};
use tauri_plugin_dialog::{DialogExt, FilePath};
use tauri_plugin_opener::OpenerExt;

// ---------------------------------------------------------------------------
// Shared types (mirror src/types/index.ts + the shapes returned by the
// Electron services).
// ---------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Server {
    pub id: String,
    pub name: String,
    pub hostname: String,
    pub port: u16,
    pub username: String,
    pub auth_type: String, // "password" | "key" | "agent"
    #[serde(skip_serializing_if = "Option::is_none")]
    pub key_id: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub group_id: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub icon: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub notes: Option<String>,
    pub favorite: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerGroup {
    pub id: String,
    pub name: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub color: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SshKey {
    pub id: String,
    pub name: String,
    #[serde(rename = "type")]
    pub key_type: String, // "ed25519" | "rsa" | "ecdsa"
    pub public_key: String,
    pub has_passphrase: bool,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectionHistoryItem {
    pub id: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub server_id: Option<String>,
    pub server_name: String,
    pub hostname: String,
    pub port: u16,
    pub username: String,
    pub connected_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SftpFileItem {
    pub name: String,
    pub path: String,
    pub size: u64,
    pub is_directory: bool,
    pub mtime: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub permissions: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub owner: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub group: Option<serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DefaultPaths {
    pub home: String,
    pub downloads: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AuthStatus {
    pub is_lock_enabled: bool,
    pub is2_fa_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuthResult {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
}

impl From<auth::AuthResult2> for AuthResult {
    fn from(r: auth::AuthResult2) -> Self {
        Self {
            success: r.success,
            error: r.error,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TwoFaSetup {
    pub secret: String,
    pub qr_data_url: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GeneratedKey {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub public_key: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub private_key: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub fingerprint: Option<String>,
    /// Full keygen result is service-defined; extra fields pass through.
    #[serde(flatten)]
    pub extra: serde_json::Map<String, serde_json::Value>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KeyFilePick {
    pub file_path: String,
    pub file_name: String,
    pub content: String,
}

// --- Command parameter shapes ---------------------------------------------

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct GenerateKeyOpts {
    #[serde(rename = "type")]
    pub key_type: String, // "ed25519" | "rsa"
    #[serde(default)]
    pub comment: Option<String>,
    #[serde(default)]
    pub bits: Option<u32>,
    #[serde(default)]
    pub passphrase: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ValidateKeyOpts {
    pub private_key: String,
    #[serde(default)]
    pub passphrase: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ConnectSshOpts {
    pub session_id: String,
    #[serde(default)]
    pub server_id: Option<String>,
    #[serde(default)]
    pub server_name: Option<String>,
    pub hostname: String,
    #[serde(default = "default_ssh_port")]
    pub port: u16,
    pub username: String,
    pub auth_type: String, // "password" | "key" | "agent"
    #[serde(default)]
    pub password: Option<String>,
    #[serde(default)]
    pub key_id: Option<String>,
    #[serde(default)]
    pub private_key: Option<String>,
    #[serde(default)]
    pub passphrase: Option<String>,
    #[serde(default = "default_cols")]
    pub cols: u16,
    #[serde(default = "default_rows")]
    pub rows: u16,
    /// Passed by the frontend (App.tsx) but ignored by Electron's ipc
    /// handler; kept so the contract tolerates it.
    #[serde(default)]
    pub keepalive_interval: Option<u32>,
}

fn default_ssh_port() -> u16 {
    22
}
fn default_cols() -> u16 {
    80
}
fn default_rows() -> u16 {
    24
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VerifyAuthParams {
    #[serde(default)]
    pub password: Option<String>,
    #[serde(default)]
    pub code2_fa: Option<String>,
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

fn lock_db<'a>(state: &'a State<'_, AppState>) -> Result<MutexGuard<'a, Db>, String> {
    state.db.lock().map_err(|e| e.to_string())
}

fn file_path_string(fp: FilePath) -> String {
    match fp {
        FilePath::Path(p) => p.to_string_lossy().into_owned(),
        FilePath::Url(u) => u.to_string(),
    }
}

// ===========================================================================
// Window controls (replaces Electron 'window:minimize' / 'window:maximize'
// / 'window:close' ipcMain.on handlers in main.ts). The app uses a
// frameless window (decorations: false), so these are the only way to
// control the window, driven by TitleBar.tsx.
// ===========================================================================

#[tauri::command]
pub fn window_minimize(window: Window) -> Result<(), String> {
    window.minimize().map_err(|e| e.to_string())
}

#[tauri::command]
pub fn window_maximize(window: Window) -> Result<(), String> {
    if window.is_maximized().map_err(|e| e.to_string())? {
        window.unmaximize().map_err(|e| e.to_string())
    } else {
        window.maximize().map_err(|e| e.to_string())
    }
}

#[tauri::command]
pub fn window_close(window: Window) -> Result<(), String> {
    window.close().map_err(|e| e.to_string())
}

// ===========================================================================
// Open external URL (replaces Electron 'shell:openExternal'). Same guard
// as Electron: only http(s) URLs are opened, anything else is silently
// ignored and still returns Ok(true).
// ===========================================================================

#[tauri::command]
pub fn shell_open_external(app: AppHandle, url: String) -> Result<bool, String> {
    if url.starts_with("https://") || url.starts_with("http://") {
        app.opener()
            .open_url(url, None::<&str>)
            .map_err(|e| e.to_string())?;
    }
    Ok(true)
}

// ===========================================================================
// Servers & groups (replaces electron/ipc/serverIpc.ts)
// ===========================================================================

#[tauri::command]
pub fn list_servers(state: State<'_, AppState>) -> Result<Vec<Server>, String> {
    lock_db(&state)?.get_servers()
}

#[tauri::command]
pub fn get_server(state: State<'_, AppState>, id: String) -> Result<Option<Server>, String> {
    lock_db(&state)?.get_server(&id)
}

#[tauri::command]
pub fn save_server(
    state: State<'_, AppState>,
    server: Server,
    password_credential: Option<String>,
) -> Result<bool, String> {
    // Option<String> from JS: None = arg absent (leave stored password
    // alone); Some("") = clear it; Some(pw) = store it.
    lock_db(&state)?.save_server(&server, password_credential.map(Some))?;
    Ok(true)
}

#[tauri::command]
pub fn delete_server(state: State<'_, AppState>, id: String) -> Result<bool, String> {
    lock_db(&state)?.delete_server(&id)?;
    Ok(true)
}

#[tauri::command]
pub fn list_groups(state: State<'_, AppState>) -> Result<Vec<ServerGroup>, String> {
    lock_db(&state)?.get_groups()
}

#[tauri::command]
pub fn save_group(state: State<'_, AppState>, group: ServerGroup) -> Result<bool, String> {
    lock_db(&state)?.save_group(&group)?;
    Ok(true)
}

#[tauri::command]
pub fn delete_group(state: State<'_, AppState>, id: String) -> Result<bool, String> {
    lock_db(&state)?.delete_group(&id)?;
    Ok(true)
}

// ===========================================================================
// SSH keys (replaces electron/ipc/keyIpc.ts)
// ===========================================================================

#[tauri::command]
pub fn list_keys(state: State<'_, AppState>) -> Result<Vec<SshKey>, String> {
    lock_db(&state)?.get_keys()
}

#[tauri::command]
pub async fn browse_key_file(app: AppHandle) -> Result<Option<KeyFilePick>, String> {
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("Select SSH Private Key File")
            .add_filter(
                "SSH Private Keys (*.pem, *.key, id_*, *.ppk)",
                &["pem", "key", "ppk", "*"],
            )
            .add_filter("All Files (*.*)", &["*"])
            .blocking_pick_file()
    })
    .await
    .map_err(|e| e.to_string())?;
    let Some(fp) = picked else {
        return Ok(None);
    };
    let path = file_path_string(fp);
    let content = std::fs::read_to_string(&path).map_err(|e| e.to_string())?;
    let file_name = std::path::Path::new(&path)
        .file_name()
        .map(|n| n.to_string_lossy().into_owned())
        .unwrap_or_default();
    Ok(Some(KeyFilePick {
        file_path: path,
        file_name,
        content,
    }))
}

#[tauri::command]
pub fn generate_key(opts: GenerateKeyOpts) -> Result<GeneratedKey, String> {
    let comment = opts.comment.as_deref().unwrap_or("nexusssh-key");
    let parts = match opts.key_type.as_str() {
        "ed25519" => keys::generate_ed25519(comment, opts.passphrase.as_deref())?,
        "rsa" => keys::generate_rsa(
            opts.bits.unwrap_or(2048),
            comment,
            opts.passphrase.as_deref(),
        )?,
        other => return Err(format!("Unsupported key type: {other}")),
    };
    Ok(GeneratedKey {
        public_key: Some(parts.public_key),
        private_key: Some(parts.private_key),
        fingerprint: Some(parts.fingerprint),
        extra: serde_json::Map::new(),
    })
}

#[tauri::command]
pub fn validate_key(opts: ValidateKeyOpts) -> Result<serde_json::Value, String> {
    Ok(keys::parse_key(&opts.private_key, opts.passphrase.as_deref()))
}

#[tauri::command]
pub fn save_key(
    state: State<'_, AppState>,
    key: SshKey,
    private_key_text: Option<String>,
    passphrase: Option<String>,
) -> Result<bool, String> {
    lock_db(&state)?.save_key(&key, private_key_text.map(Some), passphrase.map(Some))?;
    Ok(true)
}

#[tauri::command]
pub fn delete_key(state: State<'_, AppState>, id: String) -> Result<bool, String> {
    lock_db(&state)?.delete_key(&id)?;
    Ok(true)
}

// ===========================================================================
// SSH sessions (replaces electron/ipc/sshIpc.ts).
// NOTE: Electron's ssh:connect returns true immediately and connects
// asynchronously, reporting progress via "ssh:status" / "ssh:data" /
// "ssh:host-key-verify" events. This implementation keeps that behaviour:
// connect_ssh resolves stored credentials, spawns the background connect
// task and returns Ok(true) at once. It does NOT await the connection.
// ===========================================================================

#[tauri::command]
pub async fn connect_ssh(
    state: State<'_, AppState>,
    opts: ConnectSshOpts,
) -> Result<bool, String> {
    // Resolve stored credentials exactly like Electron's sshIpc handler:
    // when serverId is given, the backend reads the stored password / key /
    // passphrase itself; the frontend does NOT send secrets in that case.
    let mut resolved = ResolvedConnectOpts::from(&opts);
    {
        let db = lock_db(&state)?;
        if let Some(server_id) = &opts.server_id {
            if let Some(server) = db.get_server(server_id)? {
                if server.auth_type == "password" {
                    if let Some(pw) = db.get_secret(&format!("server_pwd_{}", server.id)) {
                        resolved.password = Some(pw);
                    }
                } else if server.auth_type == "key" {
                    if let Some(key_id) = &server.key_id {
                        if let Some(pk) = db.get_secret(&format!("key_priv_{key_id}")) {
                            resolved.private_key = Some(pk);
                        }
                        if let Some(pp) = db.get_secret(&format!("key_pass_{key_id}")) {
                            resolved.passphrase = Some(pp);
                        }
                    }
                }
            }
        } else if let Some(key_id) = &opts.key_id {
            if let Some(pk) = db.get_secret(&format!("key_priv_{key_id}")) {
                resolved.private_key = Some(pk);
            }
            if let Some(pp) = db.get_secret(&format!("key_pass_{key_id}")) {
                resolved.passphrase = Some(pp);
            }
        }
    }
    state.ssh.connect(resolved).await?;
    Ok(true)
}

#[tauri::command]
pub async fn disconnect_ssh(state: State<'_, AppState>, session_id: String) -> Result<bool, String> {
    Ok(state.ssh.disconnect(&session_id).await)
}

#[tauri::command]
pub async fn write_ssh(
    state: State<'_, AppState>,
    session_id: String,
    data: String,
) -> Result<(), String> {
    state.ssh.write(&session_id, &data).await
}

#[tauri::command]
pub async fn resize_ssh(
    state: State<'_, AppState>,
    session_id: String,
    cols: u16,
    rows: u16,
) -> Result<(), String> {
    state.ssh.resize(&session_id, cols, rows).await
}

#[tauri::command]
pub async fn respond_host_key(
    state: State<'_, AppState>,
    verification_id: String,
    trust: bool,
) -> Result<(), String> {
    state.ssh.respond_host_key(&verification_id, trust).await;
    Ok(())
}

// ===========================================================================
// SFTP + local filesystem (replaces electron/ipc/sftpIpc.ts)
// ===========================================================================

#[tauri::command]
pub async fn list_remote_sftp(
    state: State<'_, AppState>,
    session_id: String,
    remote_path: String,
) -> Result<Vec<SftpFileItem>, String> {
    state.ssh.list_remote(&session_id, &remote_path).await
}

#[tauri::command]
pub async fn mkdir_remote_sftp(
    state: State<'_, AppState>,
    session_id: String,
    remote_path: String,
) -> Result<(), String> {
    state.ssh.mkdir_remote(&session_id, &remote_path).await
}

#[tauri::command]
pub async fn rename_remote_sftp(
    state: State<'_, AppState>,
    session_id: String,
    old_path: String,
    new_path: String,
) -> Result<(), String> {
    state.ssh.rename_remote(&session_id, &old_path, &new_path).await
}

#[tauri::command]
pub async fn delete_remote_sftp(
    state: State<'_, AppState>,
    session_id: String,
    remote_path: String,
    is_directory: bool,
) -> Result<(), String> {
    state
        .ssh
        .delete_remote(&session_id, &remote_path, is_directory)
        .await
}

#[tauri::command]
pub async fn upload_sftp(
    state: State<'_, AppState>,
    transfer_id: String,
    session_id: String,
    local_path: String,
    remote_path: String,
) -> Result<(), String> {
    state
        .ssh
        .upload_sftp(&transfer_id, &session_id, &local_path, &remote_path)
        .await
}

#[tauri::command]
pub async fn download_sftp(
    state: State<'_, AppState>,
    transfer_id: String,
    session_id: String,
    remote_path: String,
    local_path: String,
) -> Result<(), String> {
    state
        .ssh
        .download_sftp(&transfer_id, &session_id, &remote_path, &local_path)
        .await
}

#[tauri::command]
pub fn list_local_files(local_path: String) -> Result<Vec<SftpFileItem>, String> {
    ssh::list_local_files(&local_path)
}

#[tauri::command]
pub fn mkdir_local(dir_path: String) -> Result<(), String> {
    ssh::mkdir_local(&dir_path)
}

#[tauri::command]
pub fn rename_local(old_path: String, new_path: String) -> Result<(), String> {
    ssh::rename_local(&old_path, &new_path)
}

#[tauri::command]
pub fn delete_local(target_path: String, is_directory: bool) -> Result<(), String> {
    ssh::delete_local(&target_path, is_directory)
}

#[tauri::command]
pub fn get_default_paths() -> Result<DefaultPaths, String> {
    let (home, downloads) = ssh::default_paths();
    Ok(DefaultPaths { home, downloads })
}

// ===========================================================================
// Encrypted backup & restore (replaces electron/ipc/backupIpc.ts).
// Native save/open dialogs via tauri-plugin-dialog; returns
// { canceled: true } when the user cancels, { success: true, filePath }
// on export, { success: true, ...stats } on import — same shapes as
// Electron. The .nexuskey envelope format is byte-compatible (see
// backup.rs).
// ===========================================================================

#[tauri::command]
pub async fn export_encrypted(
    app: AppHandle,
    state: State<'_, AppState>,
    master_password: String,
) -> Result<serde_json::Value, String> {
    let date_str = now_iso().chars().take(10).collect::<String>();
    let default_name = format!("nexusssh-encrypted-backup-{date_str}.nexuskey");
    let db = state.db.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("Export Encrypted NexusSSH Configuration")
            .set_file_name(&default_name)
            .add_filter("NexusSSH Encrypted Backup (*.nexuskey)", &["nexuskey"])
            .add_filter("JSON Files (*.json)", &["json"])
            .blocking_save_file()
    })
    .await
    .map_err(|e| e.to_string())?;
    let Some(fp) = picked else {
        return Ok(json!({ "canceled": true }));
    };
    let file_path = file_path_string(fp);
    let envelope = {
        let guard = db.lock().map_err(|e| e.to_string())?;
        backup::export_envelope(&guard, &master_password)?
    };
    let text = serde_json::to_string_pretty(&envelope).map_err(|e| e.to_string())?;
    std::fs::write(&file_path, text).map_err(|e| e.to_string())?;
    Ok(json!({ "success": true, "filePath": file_path }))
}

#[tauri::command]
pub async fn import_encrypted(
    app: AppHandle,
    state: State<'_, AppState>,
    master_password: String,
) -> Result<serde_json::Value, String> {
    let db = state.db.clone();
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog()
            .file()
            .set_title("Import Encrypted NexusSSH Configuration")
            .add_filter(
                "NexusSSH Encrypted Backup (*.nexuskey, *.json)",
                &["nexuskey", "json"],
            )
            .blocking_pick_file()
    })
    .await
    .map_err(|e| e.to_string())?;
    let Some(fp) = picked else {
        return Ok(json!({ "canceled": true }));
    };
    let file_path = file_path_string(fp);
    let content = std::fs::read_to_string(&file_path).map_err(|e| e.to_string())?;
    let envelope: Value = serde_json::from_str(&content)
        .map_err(|_| "Invalid backup file format. Expected NexusSSH encrypted backup.".to_string())?;
    let stats = {
        let guard = db.lock().map_err(|e| e.to_string())?;
        backup::import_envelope(&guard, &envelope, &master_password)?
    };
    let mut out = serde_json::Map::new();
    out.insert("success".to_string(), Value::Bool(true));
    if let Some(obj) = stats.as_object() {
        for (k, v) in obj {
            out.insert(k.clone(), v.clone());
        }
    }
    Ok(Value::Object(out))
}

// ===========================================================================
// Security & 2FA (replaces electron/ipc/authIpc.ts)
// ===========================================================================

#[tauri::command]
pub fn get_auth_status(state: State<'_, AppState>) -> Result<AuthStatus, String> {
    let db = lock_db(&state)?;
    let (is_lock_enabled, is2_fa_enabled) = auth::get_security_status(&db);
    Ok(AuthStatus {
        is_lock_enabled,
        is2_fa_enabled,
    })
}

#[tauri::command]
pub fn verify_auth(state: State<'_, AppState>, params: VerifyAuthParams) -> Result<AuthResult, String> {
    let db = lock_db(&state)?;
    let (is_lock_enabled, is2_fa_enabled) = auth::get_security_status(&db);
    if is_lock_enabled {
        let Some(password) = params.password.as_deref() else {
            return Ok(AuthResult {
                success: false,
                error: Some("Password is required".to_string()),
            });
        };
        if !auth::verify_master_password(&db, password) {
            return Ok(AuthResult {
                success: false,
                error: Some("Incorrect master password".to_string()),
            });
        }
    }
    if is2_fa_enabled {
        let Some(code) = params.code2_fa.as_deref() else {
            return Ok(AuthResult {
                success: false,
                error: Some("2FA authentication code is required".to_string()),
            });
        };
        if !auth::verify_login_2fa(&db, code) {
            return Ok(AuthResult {
                success: false,
                error: Some("Invalid 2FA code. Please check your Authenticator app.".to_string()),
            });
        }
    }
    Ok(AuthResult {
        success: true,
        error: None,
    })
}

#[tauri::command]
pub fn set_master_password(state: State<'_, AppState>, password: String) -> Result<AuthResult, String> {
    let db = lock_db(&state)?;
    Ok(auth::set_master_password(&db, &password).into())
}

#[tauri::command]
pub fn disable_master_password(
    state: State<'_, AppState>,
    current_password: String,
) -> Result<AuthResult, String> {
    let db = lock_db(&state)?;
    Ok(auth::disable_master_password(&db, &current_password).into())
}

#[tauri::command]
pub fn generate_2fa() -> Result<TwoFaSetup, String> {
    let (secret, otpauth_url) = auth::generate_2fa_secret();
    let qr_data_url = auth::qr_data_url(&otpauth_url)?;
    Ok(TwoFaSetup {
        secret,
        qr_data_url,
    })
}

#[tauri::command]
pub fn enable_2fa(
    state: State<'_, AppState>,
    secret: String,
    verification_code: String,
) -> Result<AuthResult, String> {
    let db = lock_db(&state)?;
    Ok(auth::enable_2fa(&db, &secret, &verification_code).into())
}

#[tauri::command]
pub fn disable_2fa(state: State<'_, AppState>) -> Result<AuthResult, String> {
    let db = lock_db(&state)?;
    Ok(auth::disable_2fa(&db).into())
}

// ===========================================================================
// History & settings (replaces electron/ipc/serverIpc.ts, history:* and
// settings:* handlers). Settings are stored as string key/value pairs;
// get_settings returns Record<string, string> and the frontend coerces
// types itself (see App.tsx loadData).
// ===========================================================================

#[tauri::command]
pub fn list_history(state: State<'_, AppState>) -> Result<Vec<ConnectionHistoryItem>, String> {
    lock_db(&state)?.get_connection_history()
}

#[tauri::command]
pub fn clear_history(state: State<'_, AppState>) -> Result<bool, String> {
    lock_db(&state)?.clear_connection_history()?;
    Ok(true)
}

#[tauri::command]
pub fn get_settings(state: State<'_, AppState>) -> Result<std::collections::HashMap<String, String>, String> {
    lock_db(&state)?.get_settings()
}

#[tauri::command]
pub fn save_setting(state: State<'_, AppState>, key: String, value: String) -> Result<bool, String> {
    lock_db(&state)?.save_setting(&key, &value)?;
    Ok(true)
}

// ===========================================================================
// Clipboard (replaces the clipboard:* handlers in main.ts).
// Tauri has no built-in clipboard API, so this uses the `arboard` crate.
// The TS layer keeps the Electron fallback behaviour: copy/read first try
// the web Clipboard API (navigator.clipboard), then fall back to these
// commands. Failures (e.g. no display server) return Ok(false)/Ok("")
// rather than rejecting, matching Electron's tolerant handlers.
// ===========================================================================

#[tauri::command]
pub fn clipboard_write(text: String) -> Result<bool, String> {
    match arboard::Clipboard::new().and_then(|mut c| c.set_text(text)) {
        Ok(()) => Ok(true),
        Err(_) => Ok(false),
    }
}

/// Run an external clipboard helper and return its stdout as text.
fn run_clipboard_tool(cmd: &str, args: &[&str]) -> Option<String> {
    let output = std::process::Command::new(cmd).args(args).output().ok()?;
    if !output.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&output.stdout).into_owned();
    if text.is_empty() {
        None
    } else {
        Some(text)
    }
}

#[tauri::command]
pub fn clipboard_read() -> Result<String, String> {
    // 1. arboard (works on X11; its Wayland backend fails on this system).
    if let Ok(text) = arboard::Clipboard::new().and_then(|mut c| c.get_text()) {
        if !text.is_empty() {
            return Ok(text);
        }
    }
    // 2. Wayland clipboard via wl-paste (proven to work here).
    if let Some(text) = run_clipboard_tool("wl-paste", &[]) {
        return Ok(text);
    }
    // 3. Wayland primary selection (selected text, what middle-click pastes).
    if let Some(text) = run_clipboard_tool("wl-paste", &["--primary"]) {
        return Ok(text);
    }
    // 4. X11 fallbacks.
    if let Some(text) = run_clipboard_tool("xclip", &["-o", "-selection", "clipboard"]) {
        return Ok(text);
    }
    if let Some(text) = run_clipboard_tool("xclip", &["-o", "-selection", "primary"]) {
        return Ok(text);
    }
    Ok(String::new())
}

#[tauri::command]
pub fn clipboard_clear() -> Result<bool, String> {
    match arboard::Clipboard::new().and_then(|mut c| c.clear()) {
        Ok(()) => Ok(true),
        Err(_) => Ok(false),
    }
}
