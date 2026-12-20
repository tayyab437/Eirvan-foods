import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const publicHtmlDir = path.join(rootDir, 'public_html');
const backendDir = path.join(rootDir, 'backend');
const privateDir = path.join(rootDir, 'private');
const draftPackageDir = path.join(rootDir, 'ionos-deployment-package-phase1-fix');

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

// Assemble clean standalone draft package without modifying public_html/ or ionos-deployment-package/
fs.rmSync(draftPackageDir, { recursive: true, force: true });
const pkgPublicHtml = path.join(draftPackageDir, 'public_html');
const pkgBackend = path.join(draftPackageDir, 'backend');
const pkgPrivate = path.join(draftPackageDir, 'private');

// 1. Copy compiled Vite SPA (dist/) into draft package public_html/
copyDirFiltered(distDir, pkgPublicHtml, { excludeNames: EXCLUDED_PUBLIC_NAME });

// 2. Copy static server files from public_html/ (.htaccess, api/, .well-known/) without mutating public_html/
const rootHtaccess = path.join(publicHtmlDir, '.htaccess');
if (fs.existsSync(rootHtaccess)) {
  fs.copyFileSync(rootHtaccess, path.join(pkgPublicHtml, '.htaccess'));
}
for (const staticDir of ['api', '.well-known']) {
  const srcStaticDir = path.join(publicHtmlDir, staticDir);
  if (fs.existsSync(srcStaticDir)) {
    copyDirFiltered(srcStaticDir, path.join(pkgPublicHtml, staticDir), {
      excludeNames: EXCLUDED_PUBLIC_NAME,
    });
  }
}

// 3. Create clean hardened uploads/products skeleton inside draft package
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

// 4. Copy updated backend PHP runtime (excluding logs, backups, DS_Store)
copyDirFiltered(backendDir, pkgBackend, {
  excludeNames: (name) =>
    name === '.DS_Store' || name === 'Thumbs.db' || name.endsWith('.log') || name.endsWith('.bak'),
});

// 5. Assemble clean private/ skeleton strictly without real secrets or service-account credentials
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
  fs.copyFileSync(setupGuideSrc, path.join(draftPackageDir, 'DEPLOYMENT_SETUP_GUIDE.md'));
}

console.log(
  'Assembled clean draft package at ionos-deployment-package-phase1-fix/ without touching public_html/ or ionos-deployment-package/.'
);
