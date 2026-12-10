import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const viteBin = path.join(rootDir, 'node_modules', 'vite', 'bin', 'vite.js');

if (!fs.existsSync(viteBin)) {
  console.error('Error: Vite binary not found at node_modules/vite/bin/vite.js. Run `npm install` first.');
  process.exit(1);
}

// Remove stale dist/ output cleanly across Windows PowerShell, CMD, Linux, and macOS
fs.rmSync(distDir, { recursive: true, force: true });

const env = {
  ...process.env,
  NODE_ENV: 'production',
};

const result = spawnSync(process.execPath, [viteBin, 'build', '--mode', 'production'], {
  cwd: rootDir,
  env,
  stdio: 'inherit',
});

if (result.error) {
  console.error('Failed to launch Vite production build:', result.error.message);
  process.exit(1);
}

if (typeof result.status === 'number' && result.status !== 0) {
  process.exit(result.status);
}
