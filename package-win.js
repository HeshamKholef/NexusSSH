const { packager } = require('@electron/packager');
const path = require('path');
const fs = require('fs');

async function buildPackage() {
  console.log('Building Vite frontend and Electron scripts...');
  const { execSync } = require('child_process');
  execSync('npm run build', { stdio: 'inherit' });

  console.log('Packaging NexusSSH into standalone Windows executable (x64)...');
  const appPaths = await packager({
    dir: __dirname,
    name: 'NexusSSH',
    platform: 'win32',
    arch: 'x64',
    out: path.join(__dirname, 'release'),
    overwrite: true,
    prune: true,
    ignore: [
      /^\/src($|\/)/,
      /^\/electron($|\/)/,
      /^\/tests($|\/)/,
      /^\/\.git($|\/)/,
      /^\/tsconfig.*\.json$/,
      /^\/vite\.config\.ts$/,
      /^\/dev-runner\.js$/,
      /^\/build-electron\.js$/,
      /^\/package-win\.js$/,
    ],
  });

  console.log(`Packaging completed successfully! Output directory: ${appPaths[0]}`);
  const exePath = path.join(appPaths[0], 'NexusSSH.exe');
  if (fs.existsSync(exePath)) {
    console.log(`Executable is ready at: ${exePath}`);
  }
}

buildPackage().catch((err) => {
  console.error('Packaging failed:', err);
  process.exit(1);
});
