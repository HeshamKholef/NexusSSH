<div align="center">

<img src="assets/nexusssh-icon.svg" alt="NexusSSH logo" width="128" height="128">

# NexusSSH

**A modern, open-source SSH & SFTP desktop client — fast, secure, and 100% local.**

[![License: ISC](https://img.shields.io/badge/License-ISC-blue.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey.svg)](#installation)
[![Tauri](https://img.shields.io/badge/Tauri-2.x-24C8DB.svg)](https://tauri.app)
[![React](https://img.shields.io/badge/React-19-61DAFB.svg)](https://react.dev)
[![GitHub release](https://img.shields.io/github/v/release/HeshamKholef/NexusSSH)](https://github.com/HeshamKholef/NexusSSH/releases)

[Download](#installation) &nbsp;·&nbsp; [Features](#features) &nbsp;·&nbsp; [Build from source](#build-from-source) &nbsp;·&nbsp; [Contributing](#contributing) &nbsp;·&nbsp; [Website](https://nexusssh.hotshells.net)

</div>

---

NexusSSH is a free, open-source desktop client for SSH terminals and SFTP file transfers. It is built with [Tauri](https://tauri.app) (Rust backend) and React, so it is tiny (~8 MB), fast, and runs natively on Windows, macOS, and Linux. All of your servers, keys, and credentials stay on your own machine — no cloud, no telemetry, no account required.

## Features

### 🖥️ Interactive SSH terminal
- **xterm.js engine** — full ANSI colours, 256 colours, true colour (24-bit), Unicode and UTF-8.
- **Dynamic resize** — the PTY follows the window size automatically.
- **Full shell support** — `vim`, `nano`, `htop`, `tmux`, `systemctl` and other interactive programs work as expected.
- **Multi-tab sessions** — switch between several simultaneous SSH and SFTP connections.
- **Terminal toolbar** — font zoom, clear buffer, copy selection, paste, and reconnect.
- **Right-click paste** — PuTTY-style direct paste, plus middle-click paste of the current selection.

### 📁 Two-panel SFTP file manager
- **Dual-panel workflow** — local files on the left, remote server on the right.
- **File operations** — create directory, rename, delete, double-click navigation, breadcrumb jump.
- **Upload & download** — transfers in both directions with background chunking.
- **Transfer queue** — live progress, transfer speed, status and error reporting.

### 🛡️ Security, built in
- **OS-native keyring** — passwords, SSH keys and passphrases are encrypted at rest with the operating system's secure storage (Windows Credential Manager, macOS Keychain, Linux Secret Service). Nothing sensitive is stored in plaintext.
- **Host-key verification** — fingerprints are SHA-256. Unknown hosts require explicit trust; a changed host key triggers a high-priority MITM warning.
- **Clipboard auto-clear** — credentials are cleared from the clipboard after 15, 30 or 60 seconds (configurable).
- **Encrypted backup & restore** — export all servers, groups and keys as a single AES-256-GCM + PBKDF2 (100,000 rounds) encrypted `.nexuskey` file.
- **App lock & 2FA** — optional master-password lock and TOTP two-factor authentication.
- **Zero telemetry** — NexusSSH works 100% locally. It never phones home.

### 🔑 SSH key management
- Generate **Ed25519** or **RSA (2048/4096-bit)** key pairs, with optional passphrase.
- Import existing OpenSSH / PEM keys with automatic validation.
- One-click copy of public keys in standard OpenSSH format.

### 📂 Server profiles & organisation
- Group servers into folders with custom colours, tags and fast search.
- **Quick Connect** — connect instantly without creating a profile first.
- **Connection history** — a local record of past connections.
- **14 terminal themes** — including Cyberpunk Neon, Dracula Pro, Tokyo Night, Nord Frost, Gruvbox Dark, Catppuccin Mocha and more.

## Screenshots

> Screenshots live in [`screenshots/`](screenshots/). If the images below do not render yet, the PNG files are being added to the repo — the paths are already in place.

![Terminal session](screenshots/terminal_cyberpunk.webp)
*Terminal session — Cyberpunk Neon theme*

![Application Preferences](screenshots/app_preferences.webp)
*Application Preferences — 14 terminal themes, copy & paste, typography*

## Installation

Download the latest installer from the [**Releases page**](https://github.com/HeshamKholef/NexusSSH/releases) — installers are built automatically for every version tag.

| Platform | File | Notes |
|---|---|---|
| **Windows** | `NexusSSH_1.0.0_x64-setup.exe` | NSIS installer, 64-bit |
| **macOS** | `NexusSSH_1.0.0_aarch64.dmg` / `NexusSSH_1.0.0_x64.dmg` | Apple Silicon and Intel |
| **Linux** | `NexusSSH_1.0.0_amd64.deb` | Debian / Ubuntu |

You can also grab the latest build from the project website: <https://nexusssh.hotshells.net>

## Build from source

### Prerequisites
- [Node.js](https://nodejs.org) 20+ and npm
- [Rust](https://rustup.rs) (stable) with Cargo
- Linux build dependencies (Debian/Ubuntu):
  ```bash
  sudo apt install libwebkit2gtk-4.1-dev libappindicator3-dev librsvg2-dev patchelf
  ```

### Steps
```bash
# Clone the repo
git clone https://github.com/HeshamKholef/NexusSSH.git
cd NexusSSH

# Install frontend dependencies
npm install

# Restore the binary assets (they are stored base64-encoded so the
# repository stays text-only) and regenerate the platform icons
base64 -d build/icon.png.b64 > build/icon.png
base64 -d public/hotshells-flame.png.b64 > public/hotshells-flame.png
npx @tauri-apps/cli@2 icon build/icon.png

# Run in development mode
npm run tauri:dev

# Or build a release installer for your platform
npm run tauri:build
```

The finished installers land in `src-tauri/target/release/bundle/`.

### Tests
```bash
cargo test --manifest-path src-tauri/Cargo.toml
node tests/test-core.js
```

## Tech stack

| Layer | Technology |
|---|---|
| Desktop shell | [Tauri](https://tauri.app) v2 (Rust) |
| Frontend | React 19 + TypeScript + Vite + Tailwind CSS v4 |
| Terminal | xterm.js |
| SSH / SFTP | `russh` + `russh-sftp` (Rust) |
| Database | SQLite via `rusqlite` |
| Secure storage | OS keyring via the `keyring` crate |
| Cryptography | AES-256-GCM, PBKDF2-SHA256, Ed25519 (`aes-gcm`, `pbkdf2`, `ssh-key`) |

## Contributing

Contributions are welcome! Please:

1. Fork the repo and create a feature branch.
2. Run the tests (`cargo test` and `node tests/test-core.js`) before opening a PR.
3. Keep the UI consistent with the existing dark theme and the 16px rounded-rectangle button style.
4. Open a pull request with a clear description of the change.

Found a security issue? Please report it privately — do not open a public issue with credentials or exploit details.

## License

NexusSSH is open source under the **ISC License** — see [LICENSE](LICENSE). Copyright © 2026 HKMedia.

---

<div align="center">

Made with ❤️ by [HKMedia](https://www.hotshells.net) · Website: [nexusssh.hotshells.net](https://nexusssh.hotshells.net)

</div>
