const esbuild = require('esbuild');
const path = require('path');
const fs = require('fs');

async function build() {
  const isWatch = process.argv.includes('--watch');

  // Ensure dist-electron exists
  if (!fs.existsSync('dist-electron')) {
    fs.mkdirSync('dist-electron', { recursive: true });
  }

  // Copy sql-wasm.wasm into dist-electron for reliable offline loading
  const wasmSource = path.join(__dirname, 'node_modules', 'sql.js', 'dist', 'sql-wasm.wasm');
  const wasmDest = path.join(__dirname, 'dist-electron', 'sql-wasm.wasm');
  if (fs.existsSync(wasmSource)) {
    fs.copyFileSync(wasmSource, wasmDest);
  }

  const buildOptions = {
    entryPoints: [
      path.join(__dirname, 'electron', 'main.ts'),
      path.join(__dirname, 'electron', 'preload.ts')
    ],
    bundle: true,
    platform: 'node',
    target: 'node20',
    outdir: path.join(__dirname, 'dist-electron'),
    external: ['electron', 'ssh2', 'sql.js'],
    sourcemap: true,
    format: 'cjs',
    logLevel: 'info',
  };

  if (isWatch) {
    const ctx = await esbuild.context(buildOptions);
    await ctx.watch();
    console.log('Watching Electron source files for changes...');
  } else {
    await esbuild.build(buildOptions);
    console.log('Electron main & preload bundled successfully.');
  }
}

build().catch((err) => {
  console.error('Build failed:', err);
  process.exit(1);
});
