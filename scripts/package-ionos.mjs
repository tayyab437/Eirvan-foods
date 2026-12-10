import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const publicHtmlDir = path.join(rootDir, 'public_html');
const backendDir = path.join(rootDir, 'backend');
const privateDir = path.join(rootDir, 'private');
const packageDir = path.join(rootDir, 'ionos-deployment-package');

if (!fs.existsSync(distDir)) {
  console.error('Error: dist/ directory not found. Run `npm run build` first.');
  process.exit(1);
}

const EXCLUDED_PUBLIC_NAME = (name) =>
  /^Paste_/i.test(name) ||
  name.endsWith('.map') ||
  name.endsWith('.log') ||
  name === '.DS_Store' ||
  name === 'Thumbs.db';

function copyDirFiltered(src, dest, options = {}) {
  const { excludeNames = () => false } = options;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (excludeNames(entry.name)) {
      continue;
    }
    const srcPath = path.join(src, entry.name);
    const destPath = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      copyDirFiltered(srcPath, destPath, options);
    } else {
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

// 1. Clean old compiled Vite files inside public_html while preserving api/, uploads/, and .htaccess
const existingEntries = fs.readdirSync(publicHtmlDir, { withFileTypes: true });
for (const entry of existingEntries) {
  if (entry.name === 'api' || entry.name === 'uploads' || entry.name === '.htaccess') {
    continue;
  }
  fs.rmSync(path.join(publicHtmlDir, entry.name), { recursive: true, force: true });
}

copyDirFiltered(distDir, publicHtmlDir, { excludeNames: EXCLUDED_PUBLIC_NAME });

// Ensure uploads directory structure and PHP-execution guards remain present
fs.mkdirSync(path.join(publicHtmlDir, 'uploads', 'products'), { recursive: true });

// 2. Build clean, standalone downloadable package at ionos-deployment-package/
fs.rmSync(packageDir, { recursive: true, force: true });
const pkgPublicHtml = path.join(packageDir, 'public_html');
const pkgBackend = path.join(packageDir, 'backend');
const pkgPrivate = path.join(packageDir, 'private');

// 2a. Copy public_html excluding existing user upload files (preserve .htaccess & .gitkeep skeleton cleanly)
copyDirFiltered(publicHtmlDir, pkgPublicHtml, {
  excludeNames: (name) => EXCLUDED_PUBLIC_NAME(name) || name === 'uploads',
});

// Create clean hardened uploads/products directory inside package
fs.mkdirSync(path.join(pkgPublicHtml, 'uploads', 'products'), { recursive: true });
for (const guardFile of [
  ['uploads/.htaccess', 'uploads/.htaccess'],
  ['uploads/products/.htaccess', 'uploads/products/.htaccess'],
  ['uploads/products/.gitkeep', 'uploads/products/.gitkeep'],
]) {
  const srcGuard = path.join(publicHtmlDir, guardFile[0]);
  if (fs.existsSync(srcGuard)) {
    fs.copyFileSync(srcGuard, path.join(pkgPublicHtml, guardFile[1]));
  }
}

// 2b. Copy backend PHP runtime (excluding logs, backups, DS_Store)
copyDirFiltered(backendDir, pkgBackend, {
  excludeNames: (name) =>
    name === '.DS_Store' || name === 'Thumbs.db' || name.endsWith('.log') || name.endsWith('.bak'),
});

// 2c. Assemble private/ directory strictly without real secrets, service-account.json, logs, or cache artifacts
fs.mkdirSync(path.join(pkgPrivate, 'config'), { recursive: true });
fs.mkdirSync(path.join(pkgPrivate, 'credentials'), { recursive: true });
fs.mkdirSync(path.join(pkgPrivate, 'cache'), { recursive: true });
fs.mkdirSync(path.join(pkgPrivate, 'logs'), { recursive: true });

for (const relPath of [
  '.htaccess',
  'config/secrets.example.php',
  'config/secrets.staging.example.php',
  'credentials/README.txt',
  'credentials/.gitkeep',
  'cache/.htaccess',
  'cache/.gitkeep',
  'logs/.htaccess',
  'logs/.gitkeep',
]) {
  const srcFile = path.join(privateDir, relPath);
  if (fs.existsSync(srcFile)) {
    fs.copyFileSync(srcFile, path.join(pkgPrivate, relPath));
  }
}

const setupGuideSrc = path.join(rootDir, 'DEPLOYMENT_SETUP_GUIDE.md');
if (fs.existsSync(setupGuideSrc)) {
  fs.copyFileSync(setupGuideSrc, path.join(packageDir, 'DEPLOYMENT_SETUP_GUIDE.md'));
}

console.log('Successfully synced dist/ -> public_html/ and assembled clean ionos-deployment-package/ (public_html/, backend/, private/, DEPLOYMENT_SETUP_GUIDE.md).');
