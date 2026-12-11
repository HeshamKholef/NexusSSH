/// <reference types="vite/client" />

// NexusSSH (Tauri): the frontend talks to the backend through the
// `tauriApi` object in ./lib/tauri-api.ts — there is no
// `window.electronAPI` anymore. This file intentionally declares
// nothing on `window` so any leftover Electron call fails type-check.
