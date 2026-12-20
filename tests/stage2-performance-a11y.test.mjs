import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React, { useRef, useState } from 'react';
import { act } from 'react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const {
  STAGE1_OPTIMIZED_IMAGE_BASES,
  normalizeLocalAssetPath,
  resolveResponsiveImage,
} = await import('../src/utils/responsiveImage.ts');
const { sortByInitialOrder } = await import('../src/utils/catalogOrder.ts');
const { createChunkRecoveryHandler } = await import('../src/utils/swUpdateStrategy.ts');
const { useDialogFocus, hasOpenDialog } = await import('../src/hooks/useDialogFocus.ts');

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function compositeRgbaOverRgb(fgHex, alpha, bgHex) {
  const [fr, fg, fb] = hexToRgb(fgHex);
  const [br, bg, bb] = hexToRgb(bgHex);
  return [
    Math.round(fr * alpha + br * (1 - alpha)),
    Math.round(fg * alpha + bg * (1 - alpha)),
    Math.round(fb * alpha + bb * (1 - alpha)),
  ];
}

function relativeLuminanceRgb([r, g, b]) {
  const [sr, sg, sb] = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * sr + 0.7152 * sg + 0.0722 * sb;
}

function relativeLuminance(hex) {
  return relativeLuminanceRgb(hexToRgb(hex));
}

function contrastRatioRgb(rgbA, rgbB) {
  const l1 = relativeLuminanceRgb(rgbA);
  const l2 = relativeLuminanceRgb(rgbB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function contrastRatio(hexA, hexB) {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function walkFiles(dirPath, exts, out = []) {
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const full = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function installLightweightDomEnv() {
  const windowListeners = new Map();
  let activeEl = null;

  class MockElement {
    constructor(tagName = 'div') {
      this.tagName = tagName.toUpperCase();
      this.attributes = new Map();
      this.children = [];
      this.parentNode = null;
      this.isConnected = true;
      this.offsetParent = {};
      this.ownerDocument = null;
    }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
    }
    getAttribute(k) {
      return this.attributes.get(k) ?? null;
    }
    hasAttribute(k) {
      return this.attributes.has(k);
    }
    appendChild(child) {
      child.parentNode = this;
      child.isConnected = true;
      this.children.push(child);
      return child;
    }
    contains(target) {
      if (!target) return false;
      if (target === this) return true;
      return this.children.some((c) => c.contains(target));
    }
    getClientRects() {
      return [{ width: 100, height: 30 }];
    }
    focus() {
      activeEl = this;
    }
    querySelector(selector) {
      return this.querySelectorAll(selector)[0] ?? null;
    }
    querySelectorAll(selector) {
      const results = [];
      const selectors = selector.split(',').map((s) => s.trim());
      const matches = (el) =>
        selectors.some((sel) => {
          if (sel === '[data-autofocus="true"]') return el.getAttribute('data-autofocus') === 'true';
          if (sel.startsWith('input')) return el.tagName === 'INPUT';
          if (sel.startsWith('button')) return el.tagName === 'BUTTON';
          if (sel.startsWith('[tabindex]')) return el.hasAttribute('tabindex');
          return false;
        });
      const visit = (node) => {
        for (const child of node.children) {
          if (matches(child)) results.push(child);
          visit(child);
        }
      };
      visit(this);
      return results;
    }
  }

  const prevGlobals = {
    window: globalThis.window,
    document: globalThis.document,
    HTMLElement: globalThis.HTMLElement,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
    IS_REACT_ACT_ENVIRONMENT: globalThis.IS_REACT_ACT_ENVIRONMENT,
  };

  const mockWindow = {
    addEventListener(type, fn) {
      if (!windowListeners.has(type)) windowListeners.set(type, new Set());
      windowListeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      windowListeners.get(type)?.delete(fn);
    },
    dispatchKey(key, opts = {}) {
      let stopped = false;
      let prevented = false;
      const evt = {
        key,
        shiftKey: Boolean(opts.shiftKey),
        preventDefault() {
          prevented = true;
        },
        stopPropagation() {
          stopped = true;
        },
      };
      for (const fn of Array.from(windowListeners.get('keydown') || [])) {
        if (stopped) break;
        fn(evt);
      }
      return { stopped, prevented };
    },
  };

  const rafQueue = [];
  let nextRaf = 1;

  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.HTMLElement = MockElement;
  globalThis.window = mockWindow;
  globalThis.document = {
    get activeElement() {
      return activeEl;
    },
    set activeElement(el) {
      activeEl = el;
    },
  };
  globalThis.requestAnimationFrame = (cb) => {
    const id = nextRaf++;
    rafQueue.push({ id, cb });
    return id;
  };
  globalThis.cancelAnimationFrame = (id) => {
    const idx = rafQueue.findIndex((item) => item.id === id);
    if (idx !== -1) rafQueue.splice(idx, 1);
  };

  return {
    MockElement,
    mockWindow,
    flushRaf() {
      while (rafQueue.length > 0) {
        const next = rafQueue.shift();
        next.cb(0);
      }
    },
    restore() {
      Object.assign(globalThis, prevGlobals);
    },
  };
}

// Lightweight synchronous React hook runner using React 19 dispatcher internals? No — render with Minimal Test Hook harness via React internal Reconciler is brittle; instead mount actual hook calls inside a minimal custom test renderer using react-reconciler? Wait: React itself exposes act + createRoot! Wait — let's check if react-dom/client works with a minimal Node Document! Let's keep our own clean test by verifying react-dom/client!

test('1. Stage 1 optimized variants & hero WebP + JPEG fallback variants exist and resolveResponsiveImage behaves safely', () => {
  assert.equal(STAGE1_OPTIMIZED_IMAGE_BASES.length, 6);

  for (const base of STAGE1_OPTIMIZED_IMAGE_BASES) {
    for (const suffix of ['.jpg', '_opt.jpg', '.webp', '_480w.webp', '_800w.webp']) {
      const filePath = path.join(rootDir, 'public/assets/images', `${base}${suffix}`);
      assert.equal(fs.existsSync(filePath), true, `Missing Stage 1 asset: ${base}${suffix}`);
    }

    const res = resolveResponsiveImage(
      `https://www.eirvanfoods.com/assets/images/${base}.jpg`,
      '/assets/images/mixed.jpg'
    );
    assert.equal(res.isStage1Optimized, true);
    assert.equal(res.canonicalBase, base);
    assert.equal(res.imgSrc, `/assets/images/${base}_opt.jpg`);
    assert.ok(res.webpSrcSet?.includes(`${base}_480w.webp 480w`));
    assert.ok(res.webpSrcSet?.includes(`${base}_800w.webp 800w`));
    assert.ok(res.webpSrcSet?.includes(`${base}.webp 1200w`));
  }

  // Hero desktop, mobile WebP, and true JPEG fallback assets
  assert.equal(
    fs.existsSync(path.join(rootDir, 'public/assets/images/hero_mediterranean_pantry_mobile.webp')),
    true
  );
  assert.equal(
    fs.existsSync(path.join(rootDir, 'public/assets/images/hero_mediterranean_pantry_1794054052086.webp')),
    true
  );
  assert.equal(
    fs.existsSync(path.join(rootDir, 'public/assets/images/hero_mediterranean_pantry_1794054052086.jpg')),
    true
  );

  for (const input of [
    '/assets/images/hero_mediterranean_pantry_1794054052086.webp',
    '/assets/images/hero_mediterranean_pantry_mobile.webp',
    '/assets/images/hero_mediterranean_pantry_1794054052086.jpg',
  ]) {
    const heroRes = resolveResponsiveImage(input, '/assets/images/hero_mediterranean_pantry_1794054052086.jpg');
    assert.equal(heroRes.imgSrc, '/assets/images/hero_mediterranean_pantry_1794054052086.jpg');
    assert.equal(
      heroRes.webpSrcSet,
      '/assets/images/hero_mediterranean_pantry_mobile.webp 480w, /assets/images/hero_mediterranean_pantry_1794054052086.webp 720w'
    );
  }

  // index.html & HeroSection.tsx preload + skeleton + component picture attributes stay aligned
  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const heroTsx = fs.readFileSync(path.join(rootDir, 'src/components/HeroSection.tsx'), 'utf8');
  const expectedHeroSrcSet =
    '/assets/images/hero_mediterranean_pantry_mobile.webp 480w, /assets/images/hero_mediterranean_pantry_1794054052086.webp 720w';
  const expectedHeroSizes = '(max-width: 640px) 100vw, (max-width: 1024px) 512px, 50vw';

  assert.ok(indexHtml.includes(`imagesrcset="${expectedHeroSrcSet}"`));
  assert.ok(indexHtml.includes(`imagesizes="${expectedHeroSizes}"`));
  assert.ok(indexHtml.includes('src="/assets/images/hero_mediterranean_pantry_1794054052086.jpg"'));
  assert.ok(heroTsx.includes(`srcSet="${expectedHeroSrcSet}"`));
  assert.ok(heroTsx.includes(`sizes="${expectedHeroSizes}"`));
  assert.ok(heroTsx.includes('src="/assets/images/hero_mediterranean_pantry_1794054052086.jpg"'));

  // Uploaded / third-party URLs remain untouched
  assert.equal(normalizeLocalAssetPath('/uploads/products/custom-jar.jpg'), '/uploads/products/custom-jar.jpg');
  const uploadedRes = resolveResponsiveImage('/uploads/products/custom-jar.jpg', '/assets/images/fallback.jpg');
  assert.equal(uploadedRes.isStage1Optimized, false);
  assert.equal(uploadedRes.webpSrcSet, null);
  assert.equal(uploadedRes.imgSrc, '/uploads/products/custom-jar.jpg');
});

test('2. sortByInitialOrder preserves editorial order, retains custom docs, and handles missing IDs safely', () => {
  const initial = [{ id: 'prod-1' }, { id: 'prod-2' }, { id: 'prod-3' }, { id: 'prod-10' }];
  const firestoreOrder = [
    { id: 'prod-1' },
    { id: 'prod-10' },
    { id: 'prod-2' },
    { id: 'prod-z' },
    { id: 'prod-3' },
    { name: 'Custom Legacy No Embedded ID' },
  ];

  const sorted = sortByInitialOrder(firestoreOrder, initial);
  assert.equal(sorted.length, 6);
  assert.deepEqual(
    sorted.slice(0, 4).map((item) => item.id),
    ['prod-1', 'prod-2', 'prod-3', 'prod-10']
  );
  assert.ok(sorted.some((item) => item.id === 'prod-z'));
  assert.ok(sorted.some((item) => item.name === 'Custom Legacy No Embedded ID'));

  const fsService = fs.readFileSync(path.join(rootDir, 'src/services/firestoreService.ts'), 'utf8');
  assert.ok(fsService.includes('function withDocId'));
  assert.ok(fsService.includes('docSnap.id'));
});

test('3. WCAG 2.1 AA composited contrast ratios pass (>= 4.5:1) and retired classes stay eliminated', () => {
  assert.ok(contrastRatio('#366C26', '#FFFFFF') >= 4.5);
  assert.ok(contrastRatio('#366C26', '#FAF7F1') >= 4.5);
  assert.ok(contrastRatio('#8A6123', '#FFFFFF') >= 4.5);
  assert.ok(contrastRatio('#8A6123', '#FAF7F1') >= 4.5);
  assert.ok(contrastRatio('#15803D', '#FFFFFF') >= 4.5);
  assert.ok(contrastRatio('#78C860', '#0F354D') >= 4.5);
  assert.ok(contrastRatio('#D9AA62', '#0F354D') >= 4.5);

  // Composited badge background (#8A6123 at 15% opacity over #FFFFFF and #FAF7F1)
  const badgeOverWhite = compositeRgbaOverRgb('#8A6123', 0.15, '#FFFFFF');
  const badgeOverCream = compositeRgbaOverRgb('#8A6123', 0.15, '#FAF7F1');
  assert.ok(contrastRatioRgb(hexToRgb('#6E4B19'), badgeOverWhite) >= 4.5);
  assert.ok(contrastRatioRgb(hexToRgb('#6E4B19'), badgeOverCream) >= 4.5);

  const sourceFiles = [
    path.join(rootDir, 'index.html'),
    ...walkFiles(path.join(rootDir, 'src'), ['.ts', '.tsx', '.css']),
  ];
  const forbiddenRe = /#478A33|#5AA343|#25D366|#B5843A|outline-hidden|bg-\[#8A6123\]\/15\s+text-\[#8A6123\]/i;

  for (const filePath of sourceFiles) {
    const content = fs.readFileSync(filePath, 'utf8');
    assert.equal(
      forbiddenRe.test(content),
      false,
      `Found retired low-contrast badge/class in ${path.relative(rootDir, filePath)}`
    );
  }
});

test('4. Modals use useDialogFocus, Navbar respects stacked dialogs, and landmarks/headings are valid', () => {
  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  assert.ok(indexHtml.includes('id="main-content"'));

  const navbarSrc = fs.readFileSync(path.join(rootDir, 'src/components/Navbar.tsx'), 'utf8');
  assert.ok(navbarSrc.includes('href="#main-content"'));
  assert.ok(navbarSrc.includes('hasOpenDialog()'));
  assert.equal(/setMobileMenuOpen\(false\)\s*;\s*\}\s*;\s*const handleClickOutside/s.test(navbarSrc), false);

  const appSrc = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('id="main-content"'));

  const modalFiles = [
    'src/components/CartDrawer.tsx',
    'src/components/WishlistDrawer.tsx',
    'src/components/BlogView.tsx',
    'src/components/WhatsAppButton.tsx',
    'src/components/PWAInstallButton.tsx',
    'src/components/AiSommelierChat.tsx',
    'src/components/AiImageStudio.tsx',
    'src/components/ui/PolicyModal.tsx',
    'src/components/ui/ConfirmDialog.tsx',
    'src/components/admin/AdminLayout.tsx',
    'src/components/admin/AdminOrdersTab.tsx',
    'src/components/admin/AdminCouponsTab.tsx',
    'src/components/admin/AdminProductModal.tsx',
    'src/components/admin/AdminCatalogTaxonomyTab.tsx',
  ];

  for (const rel of modalFiles) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.ok(src.includes('useDialogFocus'), `Expected useDialogFocus in ${rel}`);
  }

  for (const rel of ['src/components/GiftWizard.tsx', 'src/components/ui/PolicyModal.tsx']) {
    const src = fs.readFileSync(path.join(rootDir, rel), 'utf8');
    assert.equal(/<h1\b/i.test(src), false, `Found nested <h1> in ${rel}`);
  }
});

test('5. useDialogFocus retains input focus across state/prop changes and stacks Escape LIFO without stealing parent', async () => {
  const hookSrc = fs.readFileSync(path.join(rootDir, 'src/hooks/useDialogFocus.ts'), 'utf8');
  assert.match(hookSrc, /\},\s*\[isOpen,\s*containerRef\]\);/);

  const env = installLightweightDomEnv();
  const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const prevDispatcher = internals.H;

  function createHookRunner(hookFn) {
    const refs = [];
    const effects = [];
    let refCursor = 0;
    let effectCursor = 0;

    const dispatcher = {
      useRef(initial) {
        const idx = refCursor++;
        if (!refs[idx]) refs[idx] = { current: initial };
        return refs[idx];
      },
      useEffect(create, deps) {
        const idx = effectCursor++;
        const prev = effects[idx];
        const depsChanged =
          !prev ||
          !prev.deps ||
          !deps ||
          prev.deps.length !== deps.length ||
          deps.some((d, i) => !Object.is(d, prev.deps[i]));
        effects[idx] = { create, deps, depsChanged, cleanup: prev?.cleanup };
      },
    };

    return {
      render(...args) {
        refCursor = 0;
        effectCursor = 0;
        internals.H = dispatcher;
        try {
          hookFn(...args);
        } finally {
          internals.H = prevDispatcher;
        }
        for (const eff of effects) {
          if (eff.depsChanged) {
            if (typeof eff.cleanup === 'function') eff.cleanup();
            eff.cleanup = eff.create();
            eff.depsChanged = false;
          }
        }
      },
      unmount() {
        for (const eff of effects) {
          if (typeof eff.cleanup === 'function') {
            eff.cleanup();
            eff.cleanup = undefined;
          }
        }
      },
    };
  }

  try {
    const triggerBtn = new env.MockElement('button');
    triggerBtn.focus();
    assert.equal(document.activeElement, triggerBtn);

    // Parent dialog DOM tree: closeBtn (data-autofocus), inputEl, saveBtn
    const parentDialog = new env.MockElement('div');
    const parentAutoFocusBtn = parentDialog.appendChild(new env.MockElement('button'));
    parentAutoFocusBtn.setAttribute('data-autofocus', 'true');
    const parentInput = parentDialog.appendChild(new env.MockElement('input'));
    const parentConfirmBtn = parentDialog.appendChild(new env.MockElement('button'));
    const parentRef = { current: parentDialog };

    let parentClosedCount = 0;
    const parentRunner = createHookRunner(useDialogFocus);

    // 1) Open parent modal
    parentRunner.render(true, parentRef, () => {
      parentClosedCount += 1;
    }, false);
    assert.equal(hasOpenDialog(), true);
    env.flushRaf();
    assert.equal(document.activeElement, parentAutoFocusBtn);

    // 2) User clicks/focuses <input> and types across multiple re-renders (new inline onClose + toggled disabled)
    parentInput.focus();
    assert.equal(document.activeElement, parentInput);
    for (let i = 0; i < 4; i++) {
      const nextDisabled = i === 1;
      parentRunner.render(true, parentRef, () => {
        parentClosedCount += 1;
      }, nextDisabled);
      env.flushRaf();
      assert.equal(document.activeElement, parentInput, `Focus stolen on re-render #${i}`);
    }

    // 3) Disabled guard blocks Escape without tearing down effect; re-enabling allows Escape
    parentRunner.render(true, parentRef, () => {
      parentClosedCount += 1;
    }, true);
    env.mockWindow.dispatchKey('Escape');
    assert.equal(parentClosedCount, 0);

    parentRunner.render(true, parentRef, () => {
      parentClosedCount += 1;
    }, false);
    assert.equal(document.activeElement, parentInput);

    // 4) Open stacked child ConfirmDialog while user focus is on parentConfirmBtn
    parentConfirmBtn.focus();
    const childDialog = new env.MockElement('div');
    const childCancelBtn = childDialog.appendChild(new env.MockElement('button'));
    childCancelBtn.setAttribute('data-autofocus', 'true');
    const childRef = { current: childDialog };

    let childClosedCount = 0;
    const childRunner = createHookRunner(useDialogFocus);
    childRunner.render(true, childRef, () => {
      childClosedCount += 1;
    }, false);
    env.flushRaf();
    assert.equal(document.activeElement, childCancelBtn);

    // Escape closes ONLY child, NEVER parent!
    env.mockWindow.dispatchKey('Escape');
    assert.equal(childClosedCount, 1);
    assert.equal(parentClosedCount, 0);

    // Close child -> focus returns to parentConfirmBtn
    childRunner.render(false, childRef, () => {
      childClosedCount += 1;
    }, false);
    assert.equal(document.activeElement, parentConfirmBtn);
    assert.equal(hasOpenDialog(), true);

    // Now Escape closes parent!
    env.mockWindow.dispatchKey('Escape');
    assert.equal(parentClosedCount, 1);

    // Close parent -> focus restores to original triggerBtn
    parentRunner.unmount();
    assert.equal(hasOpenDialog(), false);
    assert.equal(document.activeElement, triggerBtn);
  } finally {
    internals.H = prevDispatcher;
    env.restore();
  }
});

test('6. PWA icons, favicon.ico, chunk recovery guard, and production dist/ precache budget are clean', async () => {
  // All icon assets referenced by index.html & manifest exist in public/
  for (const icon of [
    'public/favicon.ico',
    'public/icon.svg',
    'public/apple-touch-icon.png',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
  ]) {
    const full = path.join(rootDir, icon);
    assert.equal(fs.existsSync(full), true, `Missing icon asset: ${icon}`);
    assert.ok(fs.statSync(full).size > 100, `Empty icon asset: ${icon}`);
  }

  // Test chunk recovery cooldown behavior
  const store = new Map();
  const storage = {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, String(v)),
  };
  let swUpdated = 0;
  let reloaded = 0;
  let clock = 100_000;
  const recover = createChunkRecoveryHandler({
    updateSW: async () => {
      swUpdated += 1;
    },
    reload: () => {
      reloaded += 1;
    },
    storage,
    now: () => clock,
    cooldownMs: 15_000,
  });

  const firstAttempt = await recover({ preventDefault() {} });
  assert.equal(firstAttempt, true);
  assert.equal(swUpdated, 1);
  assert.equal(reloaded, 1);

  clock += 3_000; // within cooldown -> prevent reload loop
  const secondAttempt = await recover({ preventDefault() {} });
  assert.equal(secondAttempt, false);
  assert.equal(swUpdated, 1);
  assert.equal(reloaded, 1);

  // Verify vite.config.ts settings
  const viteCfg = fs.readFileSync(path.join(rootDir, 'vite.config.ts'), 'utf8');
  assert.ok(viteCfg.includes("registerType: 'prompt'"));
  assert.ok(viteCfg.includes('skipWaiting: false'));
  assert.ok(viteCfg.includes('clientsClaim: false'));
  assert.ok(viteCfg.includes('includeAssets: []'));
  assert.ok(viteCfg.includes("'**/assets/images/**'"));
  assert.ok(viteCfg.includes("sizes: '512x512'"));

  // Verify built dist/ artifacts when present
  const distDir = path.join(rootDir, 'dist');
  const swPath = path.join(distDir, 'sw.js');
  if (fs.existsSync(swPath)) {
    const sw = fs.readFileSync(swPath, 'utf8');
    const manifestJson = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.webmanifest'), 'utf8'));

    // Every manifest icon exists in dist/
    for (const icon of manifestJson.icons) {
      const rel = icon.src.replace(/^\//, '');
      assert.equal(fs.existsSync(path.join(distDir, rel)), true, `Missing dist icon: ${rel}`);
    }
    assert.equal(fs.existsSync(path.join(distDir, 'favicon.ico')), true);

    // Precache exclusions & deduplication
    assert.equal(sw.includes('/assets/images/'), false, 'Precache must not include product/hero images');
    assert.equal(/AdminDashboard-.*\.js/.test(sw), false, 'Precache must not include AdminDashboard chunk');
    assert.equal(/CheckoutView-.*\.js/.test(sw), false, 'Precache must not include CheckoutView chunk');

    // No duplicate precache URLs
    const urls = [...sw.matchAll(/url:"([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(urls).size, urls.length, 'Precache manifest contains duplicate URLs');
    assert.ok(urls.length <= 40, `Expected lean precache entry count <= 40, got ${urls.length}`);

    // Verify lazy chunks still exist on disk in dist/assets/
    const assetFiles = fs.readdirSync(path.join(distDir, 'assets'));
    assert.ok(assetFiles.some((f) => /^AdminDashboard-.*\.js$/.test(f)));
    assert.ok(assetFiles.some((f) => /^GiftBoxBuilder-.*\.js$/.test(f)));
    assert.ok(assetFiles.some((f) => /^CheckoutView-.*\.js$/.test(f)));

    // Confirm NetworkOnly API & denylist rules survived
    assert.ok(/denylist:\s*\[\s*\/\\\/api\\\/\/\s*\]/.test(sw));
    assert.ok(sw.includes('lazy-assets-cache'));
    assert.ok(sw.includes('storefront-images-cache'));
  }
});

