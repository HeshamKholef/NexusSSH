# NexusSSH — Tauri IPC Command Contract

Derived 1:1 from the Electron v1.0.0 preload surface (`electron/preload.ts`,
which exposes `window.electronAPI`) and the six IPC modules in
`electron/ipc/` (`serverIpc`, `keyIpc`, `sshIpc`, `sftpIpc`, `backupIpc`,
`authIpc`) plus the window/clipboard/shell handlers in `electron/main.ts`.

**Rules for the backend and frontend agents:**

- Do NOT change a command name, its parameters, or its return type without
  updating this file, `src-tauri/src/commands.rs`, and
  `src/lib/tauri-api.ts` together.
- Every command returns `Result<T, String>` in Rust. `Err(String)` surfaces
  in the frontend as a rejected `invoke()` promise — same as an Electron
  `ipcRenderer.invoke` rejection.
- Fire-and-forget Electron `send()` calls (`ssh:write`, `ssh:resize`,
  `ssh:host-key-response`, `window:*`) are `invoke()` commands here that
  return `Ok(())`; the TS layer awaits them the same way.
- Do NOT invent features not in v1.0.0 (no tray, no auto-updater, no port
  forwarding, no split panes, no cloud sync, no multi-window). See the
  feature inventory for the full parity list.
- The app is 100% local, zero telemetry.

**Status (2026-12-11, backend Phase 2, commit 3903624): ALL 49 commands
implemented for real** — no stubs remain. `cargo check` passes;
`cargo test` 22/22 pass (incl. live russh handshake tests against the
local sshd). Crates: russh 0.66.1 + russh-sftp 4, rusqlite 0.44
(bundled), ssh-key =0.7.0-rc.13 (pinned by russh) + rsa/ed25519-dalek
for PKCS#1/PKCS#8 import, aes-gcm + pbkdf2, keyring 4 (OS Secret
Service), arboard 3, tauri-plugin-dialog + tauri-plugin-single-instance,
qrcode + png (2FA QR rendered in Rust as PNG data URL).
Known limitations (not silent drops):
- Legacy Electron `dpapi:` secret blobs cannot be decrypted (Electron/
  Chromium OSCrypt key); affected servers are still listed from their
  legacy plaintext columns (hostname `[PROTECTED]`) instead of being
  dropped. No such DB existed on ZueS at migration time. Electron
  `aes:` fallback blobs DO still decrypt.
- SEC1 EC private keys (`BEGIN EC PRIVATE KEY`) are rejected with a
  message telling the user to convert with ssh-keygen; OpenSSH-format
  ECDSA keys parse fine. (Electron accepted SEC1 via ssh2.)
- Encrypted PKCS#1/PKCS#8 keys are rejected with a convert-with-
  ssh-keygen message; unencrypted ones import fine.
- `ssh:host-key-verify` payload uses `isChanged` / `knownFingerprint`
  per this contract (Electron sent `isMismatch` / `oldFingerprint`).
- Deleting a group/key also clears the link inside encrypted server
  profiles (Electron left the encrypted copy stale, so the link
  reappeared on next read).
- Clipboard auto-clear timing is frontend-driven (App.tsx), as in
  Electron; the backend provides write/read/clear only.

## Naming

| Electron channel | Tauri command | TS method (`tauriApi.*`) |
|---|---|---|
| `server:list` | `list_servers` | `listServers` |
| `server:get` | `get_server` | `getServer` |
| `server:save` | `save_server` | `saveServer` |
| `server:delete` | `delete_server` | `deleteServer` |
| `group:list` | `list_groups` | `listGroups` |
| `group:save` | `save_group` | `saveGroup` |
| `group:delete` | `delete_group` | `deleteGroup` |
| `key:list` | `list_keys` | `listKeys` |
| `key:browseFile` | `browse_key_file` | `browseKeyFile` |
| `key:generate` | `generate_key` | `generateKey` |
| `key:validate` | `validate_key` | `validateKey` |
| `key:save` | `save_key` | `saveKey` |
| `key:delete` | `delete_key` | `deleteKey` |
| `ssh:connect` | `connect_ssh` | `connectSSH` |
| `ssh:disconnect` | `disconnect_ssh` | `disconnectSSH` |
| `ssh:write` (send) | `write_ssh` | `writeSSH` |
| `ssh:resize` (send) | `resize_ssh` | `resizeSSH` |
| `ssh:host-key-response` (send) | `respond_host_key` | `respondHostKey` |
| `sftp:list` | `list_remote_sftp` | `listRemoteSFTP` |
| `sftp:mkdir` | `mkdir_remote_sftp` | `mkdirRemoteSFTP` |
| `sftp:rename` | `rename_remote_sftp` | `renameRemoteSFTP` |
| `sftp:delete` | `delete_remote_sftp` | `deleteRemoteSFTP` |
| `sftp:upload` | `upload_sftp` | `uploadSFTP` |
| `sftp:download` | `download_sftp` | `downloadSFTP` |
| `sftp:listLocal` | `list_local_files` | `listLocalFiles` |
| `sftp:mkdirLocal` | `mkdir_local` | `mkdirLocal` |
| `sftp:renameLocal` | `rename_local` | `renameLocal` |
| `sftp:deleteLocal` | `delete_local` | `deleteLocal` |
| `sftp:getDefaultPaths` | `get_default_paths` | `getDefaultPaths` |
| `backup:export` | `export_encrypted` | `exportEncrypted` |
| `backup:import` | `import_encrypted` | `importEncrypted` |
| `auth:getStatus` | `get_auth_status` | `getAuthStatus` |
| `auth:verify` | `verify_auth` | `verifyAuth` |
| `auth:setPassword` | `set_master_password` | `setMasterPassword` |
| `auth:disablePassword` | `disable_master_password` | `disableMasterPassword` |
| `auth:generate2Fa` | `generate_2fa` | `generate2Fa` |
| `auth:enable2Fa` | `enable_2fa` | `enable2Fa` |
| `auth:disable2Fa` | `disable_2fa` | `disable2Fa` |
| `history:list` | `list_history` | `listHistory` |
| `history:clear` | `clear_history` | `clearHistory` |
| `settings:get` | `get_settings` | `getSettings` |
| `settings:save` | `save_setting` | `saveSetting` |
| `clipboard:write` | `clipboard_write` | `copyToClipboard` * |
| `clipboard:read` | `clipboard_read` | `readClipboard` / `readClipboardAsync` * |
| `clipboard:clear` | `clipboard_clear` | `clearClipboard` * |
| `shell:openExternal` | `shell_open_external` | `openExternal` |
| `window:minimize` (send) | `window_minimize` | `minimizeWindow` |
| `window:maximize` (send) | `window_maximize` | `maximizeWindow` |
| `window:close` (send) | `window_close` | `closeWindow` |

\* Clipboard: the TS layer keeps the Electron behaviour — copy/read first
try the web Clipboard API (`navigator.clipboard`), then fall back to the
Tauri command. Tauri has no built-in clipboard API; the backend agent
must add one (e.g. the `arboard` crate).

## Commands

Types below use TS notation. `Server`, `ServerGroup`, `SSHKey`,
`ConnectionHistoryItem`, `SFTPFileItem` are the interfaces in
`src/types/index.ts`. Rust mirrors live in `src-tauri/src/commands.rs`.

### Servers & groups — `electron/ipc/serverIpc.ts`

- `list_servers()` → `Promise<Server[]>` — all saved server profiles.
- `get_server(id: string)` → `Promise<Server | null>` — one profile by id.
- `save_server(server: Server, passwordCredential?: string)` → `Promise<boolean>` — insert or update; the optional second arg is the plaintext password to store encrypted (only used when the server is new / password changed).
- `delete_server(id: string)` → `Promise<boolean>`.
- `list_groups()` → `Promise<ServerGroup[]>`.
- `save_group(group: ServerGroup)` → `Promise<boolean>`.
- `delete_group(id: string)` → `Promise<boolean>`.

### SSH keys — `electron/ipc/keyIpc.ts`

- `list_keys()` → `Promise<SSHKey[]>` — metadata only, never private keys.
- `browse_key_file()` → `Promise<{ filePath: string; fileName: string; content: string } | null>` — native open dialog; `null` when the user cancels. Filter: `*.pem, *.key, id_*, *.ppk` + all files.
- `generate_key(opts: { type: 'ed25519' | 'rsa'; comment?: string; bits?: number; passphrase?: string })` → `Promise<any>` — keygen result (public/private key, fingerprint). `bits` defaults to 2048 for RSA.
- `validate_key(opts: { privateKey: string; passphrase?: string })` → `Promise<any>` — parsed-key info; throws on invalid key / wrong passphrase.
- `save_key(key: SSHKey, privateKeyText?: string, passphrase?: string)` → `Promise<boolean>` — private key material is encrypted at rest, never stored plaintext.
- `delete_key(id: string)` → `Promise<boolean>`.

### SSH sessions — `electron/ipc/sshIpc.ts`

- `connect_ssh(opts: ConnectSshOpts)` → `Promise<boolean>` — returns `true`
  **immediately**; the connection happens asynchronously and progress is
  reported via the `ssh:status` / `ssh:data` / `ssh:host-key-verify`
  events. The Tauri implementation MUST keep this async behaviour — do
  NOT await the connection inside the command.
  ```ts
  interface ConnectSshOpts {
    sessionId: string; serverId?: string; serverName?: string;
    hostname: string; port: number; username: string;
    authType: 'password' | 'key' | 'agent';
    password?: string; keyId?: string; privateKey?: string; passphrase?: string;
    cols?: number; rows?: number; keepaliveInterval?: number; // passed by App.tsx, ignored by Electron handler
  }
  ```
  When `serverId` is given, the backend resolves the stored password /
  key / passphrase itself (Electron reads them from its encrypted store
  via `db.getSecret`); the frontend does NOT send secrets in that case.
- `disconnect_ssh(sessionId: string)` → `Promise<boolean>`.
- `write_ssh(sessionId: string, data: string)` → `Promise<void>` — write keystrokes / pasted text to the PTY.
- `resize_ssh(sessionId: string, cols: number, rows: number)` → `Promise<void>` — PTY resize (`setWindow`).
- `respond_host_key(verificationId: string, trust: boolean)` → `Promise<void>` — answer a pending host-key verification prompt.

### SFTP + local filesystem — `electron/ipc/sftpIpc.ts`

- `list_remote_sftp(sessionId: string, remotePath: string)` → `Promise<SFTPFileItem[]>`.
- `mkdir_remote_sftp(sessionId: string, remotePath: string)` → `Promise<void>`.
- `rename_remote_sftp(sessionId: string, oldPath: string, newPath: string)` → `Promise<void>`.
- `delete_remote_sftp(sessionId: string, remotePath: string, isDirectory: boolean)` → `Promise<void>`.
- `upload_sftp(transferId: string, sessionId: string, localPath: string, remotePath: string)` → `Promise<void>` — reports progress via `sftp:transfer-progress` events keyed by `transferId`.
- `download_sftp(transferId: string, sessionId: string, remotePath: string, localPath: string)` → `Promise<void>` — same progress events.
- `list_local_files(localPath: string)` → `Promise<SFTPFileItem[]>` — empty path means the user's home directory.
- `mkdir_local(dirPath: string)` → `Promise<void>`.
- `rename_local(oldPath: string, newPath: string)` → `Promise<void>`.
- `delete_local(targetPath: string, isDirectory: boolean)` → `Promise<void>`.
- `get_default_paths()` → `Promise<{ home: string; downloads: string }>`.

### Encrypted backup & restore — `electron/ipc/backupIpc.ts`

- `export_encrypted(masterPassword: string)` → `Promise<{ canceled: true } | { success: true; filePath: string }>` — shows a native save dialog (default name `nexusssh-encrypted-backup-YYYY-MM-DD.nexuskey`, filter `*.nexuskey` / `*.json`); writes an AES-256-GCM + PBKDF2-SHA256 (100k rounds) envelope. Returns `{ canceled: true }` when the user cancels — the frontend checks for this.
- `import_encrypted(masterPassword: string)` → `Promise<{ canceled: true } | { success: true; [stat: string]: any }>` — native open dialog (`*.nexuskey`, `*.json`); wrong password / corrupt file must reject with a clear error. Use `tauri-plugin-dialog` for the native dialogs.

### Security & 2FA — `electron/ipc/authIpc.ts`

- `get_auth_status()` → `Promise<{ isLockEnabled: boolean; is2FaEnabled: boolean }>` — queried on startup.
- `verify_auth(params: { password?: string; code2Fa?: string })` → `Promise<{ success: boolean; error?: string }>` — verifies master password (if lock enabled) and/or TOTP code (if 2FA enabled).
- `set_master_password(password: string)` → `Promise<{ success: boolean; error?: string }>` — PBKDF2 100,000 rounds SHA-256.
- `disable_master_password(currentPassword: string)` → `Promise<{ success: boolean; error?: string }>`.
- `generate_2fa()` → `Promise<{ secret: string; qrDataUrl: string }>` — new TOTP secret + QR code data URL (cyan `#00f0ff` on `#08090f`, margin 1).
- `enable_2fa(secret: string, verificationCode: string)` → `Promise<{ success: boolean; error?: string }>`.
- `disable_2fa()` → `Promise<{ success: boolean }>`.

### History & settings — `electron/ipc/serverIpc.ts` (history/settings handlers)

- `list_history()` → `Promise<ConnectionHistoryItem[]>`.
- `clear_history()` → `Promise<boolean>`.
- `get_settings()` → `Promise<Record<string, string>>` — string key/value pairs; the frontend coerces types itself (numbers, booleans) in `App.tsx` `loadData`.
- `save_setting(key: string, value: string)` → `Promise<boolean>`.

### Clipboard — `electron/main.ts` handlers

- `clipboard_write(text: string)` → `Promise<boolean>`.
- `clipboard_read()` → `Promise<string>` — `''` when empty.
- `clipboard_clear()` → `Promise<boolean>`.

### Shell & window — `electron/main.ts` (**implemented**)

- `shell_open_external(url: string)` → `Promise<boolean>` — opens http(s) URLs in the system browser via the opener plugin; non-http(s) URLs are ignored and still return `true` (Electron parity).
- `window_minimize()` → `Promise<void>` — minimizes the main window.
- `window_maximize()` → `Promise<void>` — toggles maximize / unmaximize.
- `window_close()` → `Promise<void>` — closes the main window.

## Backend → frontend events

Electron used `webContents.send(channel, payload)` from the services.
Tauri equivalent: `app.emit(event, payload)`; the frontend subscribes with
`listen()` (see `src/lib/tauri-api.ts`). Event names are unchanged.

| Event | Payload | Emitted when |
|---|---|---|
| `ssh:data` | `{ sessionId: string; data: string }` | PTY output (UTF-8) from a session |
| `ssh:status` | `{ sessionId: string; status: 'connecting' \| 'connected' \| 'disconnected' \| 'error'; error?: string }` | Session state change; `error` carries the friendly message (ECONNREFUSED, ENOTFOUND, ETIMEDOUT, auth failures, …) |
| `ssh:host-key-verify` | `{ verificationId: string; sessionId: string; hostname: string; port: number; algorithm: string; fingerprint: string; isChanged?: boolean; knownFingerprint?: string }` | Unknown host key (user must trust) or changed host key (MITM warning). The frontend answers with `respond_host_key(verificationId, trust)`. `verificationId` format in Electron: `v_<ms>_<rand>`. |
| `sftp:transfer-progress` | `{ transferId: string; transferred: number; total: number; speed: number; progress: number; status: 'transferring' \| 'completed' \| 'failed' \| 'cancelled'; error?: string }` | During and at the end of an upload/download. `speed` is bytes/second, `progress` is 0–100. |

## Notes for the backend agent

- **Single-instance lock:** Electron enforces one instance (`requestSingleInstanceLock`, second instance focuses the window). Tauri equivalent is `tauri-plugin-single-instance` — not yet added; add it when the backend lands.
- **Credential storage:** Electron used `safeStorage` (DPAPI on Windows, OS keyring on Linux). Tauri equivalent: the system keyring / OS secret service (e.g. `keyring` crate). Secrets must never land in SQLite, logs, or console output.
- **Database:** Electron used SQLite via sql.js/WASM. Tauri equivalent: `tauri-plugin-sql` (SQLite) or `rusqlite`. Same tables: servers, groups, keys, host keys, history, settings.
- **Native dialogs** (backup export/import, key file browse): use `tauri-plugin-dialog`.
- **Clipboard:** no built-in Tauri API — use a crate such as `arboard`.
- **SSH/SFTP:** no official Tauri plugin — use Rust crates (`ssh2` + a PTY approach for the interactive shell, or an async SSH crate). The PTY must support interactive programs (vim, nano, htop, tmux).
- **2FA QR:** Electron used the `qrcode` npm package in the main process; the Rust side must generate the QR data URL itself (e.g. `qrcode` crate + base64 PNG).
