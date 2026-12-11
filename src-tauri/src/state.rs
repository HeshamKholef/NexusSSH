// NexusSSH — shared backend state held by Tauri (`App::manage`).
//
// - `db`: SQLite + encrypted secrets, behind a std Mutex (all DB calls are
//   short and synchronous; async code locks it only around sync calls).
// - `ssh`: live SSH sessions + pending host-key verifications.

use crate::db::Db;
use crate::ssh::SshManager;
use std::sync::{Arc, Mutex};
use tauri::AppHandle;

pub struct AppState {
    pub db: Arc<Mutex<Db>>,
    pub ssh: Arc<SshManager>,
}

impl AppState {
    pub fn new(app: AppHandle, db: Db) -> Self {
        let db = Arc::new(Mutex::new(db));
        let ssh = Arc::new(SshManager::new(app, Arc::clone(&db)));
        Self { db, ssh }
    }
}
