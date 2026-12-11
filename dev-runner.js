const { spawn } = require('child_process');
const http = require('http');
const path = require('path');

function waitForVite() {
  return new Promise((resolve) => {
    const check = () => {
      const req = http.get('http://localhost:5173', (res) => {
        resolve();
      });
      req.on('error', () => {
        setTimeout(check, 300);
      });
    };
    check();
  });
}

async function run() {
  console.log('Waiting for Vite dev server...');
  await waitForVite();
  console.log('Vite server detected! Building Electron scripts...');

  const { execSync } = require('child_process');
  execSync('node build-electron.js', { stdio: 'inherit' });

  console.log('Starting Electron...');
  const electronPath = require('electron');
  const child = spawn(electronPath, [path.join(__dirname, 'dist-electron', 'main.js')], {
    stdio: 'inherit',
    env: { ...process.env, VITE_DEV_SERVER_URL: 'http://localhost:5173', NODE_ENV: 'development' },
  });

  child.on('close', (code) => {
    process.exit(code || 0);
  });
}

run().catch(console.error);
