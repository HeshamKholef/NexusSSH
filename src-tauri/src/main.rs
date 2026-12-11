// NexusSSH — Tauri v2 entry point.
//
// The Electron main process (electron/main.ts) is kept in the repo for
// reference. This file is the Tauri equivalent: it registers the IPC
// command contract defined in src-tauri/COMMANDS.md and implemented in
// src/commands.rs, backed by the services in src/db.rs (SQLite),
// src/secure.rs (OS-keyring master key + AES-256-GCM secrets),
// src/auth.rs (master password + TOTP), src/keys.rs (keygen/validate),
// src/backup.rs (AES-256-GCM .nexuskey envelopes) and src/ssh.rs
// (russh SSH sessions + SFTP).
//
// Database location: an existing Electron database at
// ~/.config/NexusSSH/nexusssh.db is reused when present (same plain-SQLite
// file, same tables); otherwise the Tauri app data dir is used.

#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod auth;
mod backup;
mod commands;
mod db;
mod keys;
mod secure;
mod ssh;
mod state;

use std::path::PathBuf;
use tauri::Manager;

fn resolve_db_path(app_data_dir: &std::path::Path) -> PathBuf {
    // Electron's userData dir on Linux: ~/.config/NexusSSH/nexusssh.db.
    if let Some(config_dir) = dirs::config_dir() {
        let legacy = config_dir.join("NexusSSH").join("nexusssh.db");
        if legacy.exists() {
            return legacy;
        }
    }
    app_data_dir.join("nexusssh.db")
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            // Second instance: focus the existing window (Electron
            // requestSingleInstanceLock parity).
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| secure::default_app_data_dir());
            let _ = std::fs::create_dir_all(&app_data_dir);
            let storage = secure::SecureStorage::load(&app_data_dir);
            let db_path = resolve_db_path(&app_data_dir);
            match db::Db::open(&db_path, storage) {
                Ok(database) => {
                    app.manage(state::AppState::new(app.handle().clone(), database));
                }
                Err(e) => {
                    eprintln!("NexusSSH: failed to open database at {}: {e}", db_path.display());
                    std::process::exit(1);
                }
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            // --- Window controls (implemented) ---
            commands::window_minimize,
            commands::window_maximize,
            commands::window_close,
            // --- Shell (implemented) ---
            commands::shell_open_external,
            // --- Servers & groups ---
            commands::list_servers,
            commands::get_server,
            commands::save_server,
            commands::delete_server,
            commands::list_groups,
            commands::save_group,
            commands::delete_group,
            // --- SSH keys ---
            commands::list_keys,
            commands::browse_key_file,
            commands::generate_key,
            commands::validate_key,
            commands::save_key,
            commands::delete_key,
            // --- SSH sessions ---
            commands::connect_ssh,
            commands::disconnect_ssh,
            commands::write_ssh,
            commands::resize_ssh,
            commands::respond_host_key,
            // --- SFTP + local filesystem ---
            commands::list_remote_sftp,
            commands::mkdir_remote_sftp,
            commands::rename_remote_sftp,
            commands::delete_remote_sftp,
            commands::upload_sftp,
            commands::download_sftp,
            commands::list_local_files,
            commands::mkdir_local,
            commands::rename_local,
            commands::delete_local,
            commands::get_default_paths,
            // --- Encrypted backup & restore ---
            commands::export_encrypted,
            commands::import_encrypted,
            // --- Security & 2FA ---
            commands::get_auth_status,
            commands::verify_auth,
            commands::set_master_password,
            commands::disable_master_password,
            commands::generate_2fa,
            commands::enable_2fa,
            commands::disable_2fa,
            // --- History & settings ---
            commands::list_history,
            commands::clear_history,
            commands::get_settings,
            commands::save_setting,
            // --- Clipboard ---
            commands::clipboard_write,
            commands::clipboard_read,
            commands::clipboard_clear,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
