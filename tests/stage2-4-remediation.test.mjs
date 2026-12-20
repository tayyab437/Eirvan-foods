import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const { useDialogFocus, hasOpenDialog } = await import('../src/hooks/useDialogFocus.ts');
const {
  createAdminVerificationCoordinator,
  resolveBackendSessionDiagnostic,
} = await import('../src/utils/adminAuth.ts');
const {
  createChunkRecoveryHandler,
  shouldAttemptChunkRecovery,
} = await import('../src/utils/swUpdateStrategy.ts');
const { handleNavbarSearchKeyDown } = await import('../src/components/Navbar.tsx');

function installBehavioralDomEnv() {
  const windowListeners = new Map();
  let activeEl = null;

  class MockElement {
    constructor(tagName = 'div', id = null) {
      this.tagName = tagName.toUpperCase();
      this.id = id;
      this.attributes = new Map();
      if (id) this.attributes.set('id', id);
      this.children = [];
      this.parentNode = null;
      this.isConnected = false;
      this.offsetParent = {};
      this.focusCount = 0;
    }
    setAttribute(k, v) {
      this.attributes.set(k, String(v));
      if (k === 'id') this.id = String(v);
    }
    getAttribute(k) {
      return this.attributes.get(k) ?? null;
    }
    hasAttribute(k) {
      return this.attributes.has(k);
    }
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      const syncConnected = (node, connected) => {
        node.isConnected = connected;
        for (const c of node.children) syncConnected(c, connected);
      };
      if (this.isConnected || this.tagName === 'BODY') {
        syncConnected(child, true);
      }
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx !== -1) {
        this.children.splice(idx, 1);
      }
      child.parentNode = null;
      const disconnect = (node) => {
        node.isConnected = false;
        for (const c of node.children) disconnect(c);
      };
      disconnect(child);
      if (activeEl && (activeEl === child || child.contains(activeEl))) {
        activeEl = bodyEl;
      }
      return child;
    }
    contains(target) {
      if (!target) return false;
      if (target === this) return true;
      return this.children.some((c) => c.contains(target));
    }
    closest(selector) {
      const parts = selector.split(',').map((s) => s.trim());
      let cur = this;
      while (cur) {
        for (const part of parts) {
          const attrMatch = part.match(/^\[([^=]+)="([^"]+)"\]$/);
          if (attrMatch && cur.getAttribute(attrMatch[1]) === attrMatch[2]) {
            return cur;
          }
          if (cur.tagName.toLowerCase() === part.toLowerCase()) {
            return cur;
          }
        }
        cur = cur.parentNode;
      }
      return null;
    }
    getClientRects() {
      return [{ width: 100, height: 30 }];
    }
    focus() {
      this.focusCount += 1;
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
          if (sel.startsWith('a[href]')) return el.tagName === 'A' && el.hasAttribute('href');
          if (sel.startsWith('input')) return el.tagName === 'INPUT' && !el.hasAttribute('disabled');
          if (sel.startsWith('button')) return el.tagName === 'BUTTON' && !el.hasAttribute('disabled');
          if (sel.startsWith('main')) return el.tagName === 'MAIN';
          if (sel === 'h1') return el.tagName === 'H1';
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

  const bodyEl = new MockElement('body');
  bodyEl.isConnected = true;
  activeEl = bodyEl;

  const findById = (node, id) => {
    if (node.id === id) return node;
    for (const child of node.children) {
      const found = findById(child, id);
      if (found) return found;
    }
    return null;
  };

  const prevGlobals = {
    window: globalThis.window,
    document: globalThis.document,
    HTMLElement: globalThis.HTMLElement,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    cancelAnimationFrame: globalThis.cancelAnimationFrame,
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

  globalThis.HTMLElement = MockElement;
  globalThis.window = mockWindow;
  globalThis.document = {
    body: bodyEl,
    get activeElement() {
      return activeEl;
    },
    set activeElement(el) {
      activeEl = el;
    },
    getElementById(id) {
      return findById(bodyEl, id);
    },
    querySelector(selector) {
      return bodyEl.querySelector(selector);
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
    bodyEl,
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

function createHookRunner(hookFn) {
  const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
  const prevDispatcher = internals.H;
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

function createDeferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

test('1. Dialog focus restores to #main-content or non-body fallback when trigger unmounts (delete item & filtered order)', () => {
  const env = installBehavioralDomEnv();
  try {
    const mainEl = env.bodyEl.appendChild(new env.MockElement('main', 'main-content'));
    mainEl.setAttribute('tabindex', '-1');

    // Scenario A: Deleting an item unmounts trigger row button before ConfirmDialog closes
    const listRow = mainEl.appendChild(new env.MockElement('div'));
    const deleteTrigger = listRow.appendChild(new env.MockElement('button'));
    deleteTrigger.focus();

    const confirmDialog = env.bodyEl.appendChild(new env.MockElement('div'));
    confirmDialog.setAttribute('role', 'alertdialog');
    const confirmCancel = confirmDialog.appendChild(new env.MockElement('button'));
    const confirmDelete = confirmDialog.appendChild(new env.MockElement('button'));
    const confirmRef = { current: confirmDialog };
    const confirmRunner = createHookRunner(useDialogFocus);

    confirmRunner.render(true, confirmRef, () => {}, false);
    env.flushRaf();
    assert.equal(document.activeElement, confirmCancel);

    // User confirms delete: row unmounts while ConfirmDialog closes
    confirmDelete.focus();
    mainEl.removeChild(listRow);
    assert.equal(deleteTrigger.isConnected, false);

    confirmRunner.unmount();
    env.bodyEl.removeChild(confirmDialog);
    assert.equal(document.activeElement, mainEl);
    assert.notEqual(document.activeElement, env.bodyEl);

    // Scenario B: AdminOrdersTab modal closes after order status moves it out of filtered view
    const ordersTable = mainEl.appendChild(new env.MockElement('div'));
    const inspectBtn = ordersTable.appendChild(new env.MockElement('button'));
    inspectBtn.focus();

    const orderModal = env.bodyEl.appendChild(new env.MockElement('div'));
    orderModal.setAttribute('role', 'dialog');
    const statusSelect = orderModal.appendChild(new env.MockElement('button'));
    const orderRunner = createHookRunner(useDialogFocus);

    orderRunner.render(true, { current: orderModal }, () => {}, false);
    env.flushRaf();
    assert.equal(document.activeElement, statusSelect);

    // Order status changed to Delivered -> inspected row disappears -> modal closes
    ordersTable.removeChild(inspectBtn);
    orderRunner.unmount();
    env.bodyEl.removeChild(orderModal);
    assert.equal(document.activeElement, mainEl);
    assert.notEqual(document.activeElement, env.bodyEl);

    // Scenario C: Fallback when #main-content is absent resolves to heading/landmark, never document.body
    env.bodyEl.removeChild(mainEl);
    const altMain = env.bodyEl.appendChild(new env.MockElement('main'));
    const altTrigger = altMain.appendChild(new env.MockElement('button'));
    altTrigger.focus();

    const transientModal = env.bodyEl.appendChild(new env.MockElement('div'));
    transientModal.appendChild(new env.MockElement('button'));
    const transientRunner = createHookRunner(useDialogFocus);
    transientRunner.render(true, { current: transientModal }, () => {}, false);
    env.flushRaf();

    altMain.removeChild(altTrigger);
    transientRunner.unmount();
    env.bodyEl.removeChild(transientModal);
    assert.equal(document.activeElement, altMain);
    assert.notEqual(document.activeElement, env.bodyEl);
  } finally {
    env.restore();
  }
});

test('2. Nested dialog restoration and newly opened dialog focus isolation', () => {
  const env = installBehavioralDomEnv();
  try {
    const mainEl = env.bodyEl.appendChild(new env.MockElement('main', 'main-content'));
    mainEl.setAttribute('tabindex', '-1');
    const triggerBtn = mainEl.appendChild(new env.MockElement('button'));
    triggerBtn.focus();

    const parentDialog = env.bodyEl.appendChild(new env.MockElement('div'));
    parentDialog.setAttribute('role', 'dialog');
    const parentFirst = parentDialog.appendChild(new env.MockElement('button'));
    const parentNestedTrigger = parentDialog.appendChild(new env.MockElement('button'));

    const parentRunner = createHookRunner(useDialogFocus);
    parentRunner.render(true, { current: parentDialog }, () => {}, false);
    env.flushRaf();
    assert.equal(document.activeElement, parentFirst);

    // Move focus to child-trigger inside parent dialog, open nested dialog
    parentNestedTrigger.focus();
    const childDialog = env.bodyEl.appendChild(new env.MockElement('div'));
    childDialog.setAttribute('role', 'alertdialog');
    const childBtn = childDialog.appendChild(new env.MockElement('button'));
    const childRunner = createHookRunner(useDialogFocus);
    childRunner.render(true, { current: childDialog }, () => {}, false);
    env.flushRaf();
    assert.equal(document.activeElement, childBtn);

    // Close nested child -> focus returns to parentNestedTrigger
    childRunner.unmount();
    env.bodyEl.removeChild(childDialog);
    assert.equal(document.activeElement, parentNestedTrigger);

    // Close parent -> focus returns to main triggerBtn
    parentRunner.unmount();
    env.bodyEl.removeChild(parentDialog);
    assert.equal(document.activeElement, triggerBtn);

    // Sibling replacement: Dialog 2 opens while Dialog 1 closes -> Dialog 1 must NOT steal focus from Dialog 2
    const triggerA = mainEl.appendChild(new env.MockElement('button'));
    triggerA.focus();
    const dialog1 = env.bodyEl.appendChild(new env.MockElement('div'));
    dialog1.setAttribute('role', 'dialog');
    dialog1.appendChild(new env.MockElement('button'));
    const runner1 = createHookRunner(useDialogFocus);
    runner1.render(true, { current: dialog1 }, () => {}, false);
    env.flushRaf();

    const dialog2 = env.bodyEl.appendChild(new env.MockElement('div'));
    dialog2.setAttribute('role', 'dialog');
    const dialog2Focus = dialog2.appendChild(new env.MockElement('button'));
    dialog2Focus.setAttribute('data-autofocus', 'true');
    const runner2 = createHookRunner(useDialogFocus);
    runner2.render(true, { current: dialog2 }, () => {}, false);
    env.flushRaf();
    assert.equal(document.activeElement, dialog2Focus);

    // Now Dialog 1 cleans up AFTER Dialog 2 already opened and holds focus
    runner1.unmount();
    env.bodyEl.removeChild(dialog1);
    assert.equal(document.activeElement, dialog2Focus, 'Closing Dialog 1 must not steal focus from Dialog 2');
    assert.equal(hasOpenDialog(), true);

    runner2.unmount();
    env.bodyEl.removeChild(dialog2);
    assert.equal(hasOpenDialog(), false);
  } finally {
    env.restore();
  }
});

test('3. Tab / Shift+Tab boundaries and focus-outside-dialog wrapping behave strictly per ARIA dialog rules', () => {
  const env = installBehavioralDomEnv();
  try {
    const outsideBtn = env.bodyEl.appendChild(new env.MockElement('button'));
    outsideBtn.focus();

    const dialog = env.bodyEl.appendChild(new env.MockElement('div'));
    dialog.setAttribute('role', 'dialog');
    const firstBtn = dialog.appendChild(new env.MockElement('button'));
    const middleInput = dialog.appendChild(new env.MockElement('input'));
    const lastBtn = dialog.appendChild(new env.MockElement('button'));

    const runner = createHookRunner(useDialogFocus);
    runner.render(true, { current: dialog }, () => {}, false);
    env.flushRaf();
    assert.equal(document.activeElement, firstBtn);

    // Shift+Tab on first focusable wraps to last
    const shiftOnFirst = env.mockWindow.dispatchKey('Tab', { shiftKey: true });
    assert.equal(shiftOnFirst.prevented, true);
    assert.equal(document.activeElement, lastBtn);

    // Tab on last focusable wraps to first
    const tabOnLast = env.mockWindow.dispatchKey('Tab', { shiftKey: false });
    assert.equal(tabOnLast.prevented, true);
    assert.equal(document.activeElement, firstBtn);

    // Tab in middle is allowed to advance natively without preventDefault
    middleInput.focus();
    const tabInMiddle = env.mockWindow.dispatchKey('Tab', { shiftKey: false });
    assert.equal(tabInMiddle.prevented, false);

    // Focus escapes outside dialog -> Tab pulls to first, Shift+Tab pulls to last
    outsideBtn.focus();
    assert.equal(document.activeElement, outsideBtn);
    const tabOutside = env.mockWindow.dispatchKey('Tab', { shiftKey: false });
    assert.equal(tabOutside.prevented, true);
    assert.equal(document.activeElement, firstBtn);

    outsideBtn.focus();
    const shiftTabOutside = env.mockWindow.dispatchKey('Tab', { shiftKey: true });
    assert.equal(shiftTabOutside.prevented, true);
    assert.equal(document.activeElement, lastBtn);

    runner.unmount();
    env.bodyEl.removeChild(dialog);
  } finally {
    env.restore();
  }
});

test('4. Admin verification coordinator blocks stale User A responses after sign-out, user switch (A->B), A->B->A, and unmount', async () => {
  // 4A. User A delayed -> User B signs in -> User A delayed response resolves as admin -> User B remains non-admin
  {
    const deferredA = createDeferred();
    const deferredB = createDeferred();
    let callIdx = 0;
    const state = {
      currentUser: null,
      isAdminUser: false,
      adminAuthDiagnostic: { status: 'unauthenticated', message: null, source: 'none' },
      isAuthReady: true,
    };

    const coordinator = createAdminVerificationCoordinator({
      fetchBackendSession: () => {
        callIdx += 1;
        return callIdx === 1 ? deferredA.promise : deferredB.promise;
      },
      fetchFirestoreAdminDoc: async () => ({ exists: false }),
      onStateChange: (patch) => Object.assign(state, patch),
    });

    const userA = { uid: 'uid-A', email: 'a@eirvan.test', displayName: 'A', emailVerified: true };
    const userB = { uid: 'uid-B', email: 'b@eirvan.test', displayName: 'B', emailVerified: true };

    const pA = coordinator.verifyUser(userA);
    assert.equal(state.isAuthReady, false);
    assert.equal(state.adminAuthDiagnostic.status, 'checking');

    // User B signs in while User A verification is still pending
    const pB = coordinator.verifyUser(userB);
    assert.equal(state.currentUser?.uid, 'uid-B');
    assert.equal(state.isAdminUser, false);
    assert.equal(state.adminAuthDiagnostic.status, 'checking');

    // Stale User A response arrives saying authorized! Must be discarded completely.
    deferredA.resolve({ authenticated: true, isAdmin: true, authStatus: 'authorized' });
    await pA;
    assert.equal(state.currentUser?.uid, 'uid-B');
    assert.equal(state.isAdminUser, false);
    assert.equal(state.isAuthReady, false, 'Stale User A completion must not mark User B ready prematurely');

    // User B resolves as regular shopper
    deferredB.resolve({ authenticated: true, isAdmin: false, authStatus: 'missing_admin_doc' });
    await pB;
    assert.equal(state.isAdminUser, false);
    assert.equal(state.adminAuthDiagnostic.status, 'missing_admin_doc');
    assert.equal(state.isAuthReady, true);
  }

  // 4B. Sign-out during pending verification
  {
    const deferredA = createDeferred();
    const state = { currentUser: null, isAdminUser: false, adminAuthDiagnostic: null, isAuthReady: false };
    const coordinator = createAdminVerificationCoordinator({
      fetchBackendSession: () => deferredA.promise,
      fetchFirestoreAdminDoc: async () => ({ exists: false }),
      onStateChange: (patch) => Object.assign(state, patch),
    });

    const userA = { uid: 'uid-A', email: 'a@eirvan.test', displayName: 'A', emailVerified: true };
    const pA = coordinator.verifyUser(userA);
    await coordinator.verifyUser(null);

    assert.equal(state.currentUser, null);
    assert.equal(state.isAdminUser, false);
    assert.equal(state.adminAuthDiagnostic.status, 'unauthenticated');
    assert.equal(state.isAuthReady, true);

    deferredA.resolve({ authenticated: true, isAdmin: true, authStatus: 'authorized' });
    await pA;
    assert.equal(state.currentUser, null);
    assert.equal(state.isAdminUser, false);
    assert.equal(state.adminAuthDiagnostic.status, 'unauthenticated');
  }

  // 4C. A -> B -> A transition: stale first A response must NOT overwrite second A verification
  {
    const req1A = createDeferred();
    const req2B = createDeferred();
    const req3A = createDeferred();
    const queue = [req1A, req2B, req3A];
    const state = { currentUser: null, isAdminUser: false, adminAuthDiagnostic: null, isAuthReady: false };

    const coordinator = createAdminVerificationCoordinator({
      fetchBackendSession: () => queue.shift().promise,
      fetchFirestoreAdminDoc: async () => ({ exists: false }),
      onStateChange: (patch) => Object.assign(state, patch),
    });

    const userA = { uid: 'uid-A', email: 'a@eirvan.test', displayName: 'A', emailVerified: true };
    const userB = { uid: 'uid-B', email: 'b@eirvan.test', displayName: 'B', emailVerified: true };

    const p1 = coordinator.verifyUser(userA); // seq 1 (stale admin grant before revocation)
    const p2 = coordinator.verifyUser(userB); // seq 2
    const p3 = coordinator.verifyUser(userA); // seq 3 (latest check: inactive_admin)

    req3A.resolve({ authenticated: true, isAdmin: false, authStatus: 'inactive_admin' });
    await p3;
    assert.equal(state.isAdminUser, false);
    assert.equal(state.adminAuthDiagnostic.status, 'inactive_admin');

    // Even if Request #1 resolves LAST as admin for the same UID A, seq mismatch rejects it!
    req2B.resolve({ authenticated: true, isAdmin: true, authStatus: 'authorized' });
    req1A.resolve({ authenticated: true, isAdmin: true, authStatus: 'authorized' });
    await Promise.all([p1, p2]);

    assert.equal(state.isAdminUser, false);
    assert.equal(state.adminAuthDiagnostic.status, 'inactive_admin');
  }

  // 4D. Unmount / dispose during pending verification triggers zero post-dispose state updates
  {
    const deferred = createDeferred();
    let updatesAfterDispose = 0;
    let disposed = false;

    const coordinator = createAdminVerificationCoordinator({
      fetchBackendSession: () => deferred.promise,
      fetchFirestoreAdminDoc: async () => ({ exists: false }),
      onStateChange: () => {
        if (disposed) updatesAfterDispose += 1;
      },
    });

    const p = coordinator.verifyUser({
      uid: 'uid-A',
      email: 'a@eirvan.test',
      displayName: 'A',
      emailVerified: true,
    });

    disposed = true;
    coordinator.dispose();
    deferred.resolve({ authenticated: true, isAdmin: true, authStatus: 'authorized' });
    await p;

    assert.equal(updatesAfterDispose, 0);
  }
});

test('5. Session validation rejects unauthenticated isAdmin=true and preserves OAuth redirect errors with signed-in user', async () => {
  // Missing authenticated:true or authenticated:false with isAdmin:true must NEVER grant admin
  assert.deepEqual(
    resolveBackendSessionDiagnostic({ authenticated: false, isAdmin: true, authStatus: 'authorized' }).isAdmin,
    false
  );
  assert.equal(
    resolveBackendSessionDiagnostic({ authenticated: false, isAdmin: true, authStatus: 'authorized' }).diagnostic.status,
    'invalid_token'
  );
  assert.equal(
    resolveBackendSessionDiagnostic({ isAdmin: true }).isAdmin,
    false
  );
  assert.equal(
    resolveBackendSessionDiagnostic({ authenticated: true, isAdmin: true }).isAdmin,
    true
  );

  // OAuth redirect error preserved even when authenticated user already exists
  const state = { currentUser: null, isAdminUser: false, adminAuthDiagnostic: null, isAuthReady: false };
  const coordinator = createAdminVerificationCoordinator({
    fetchBackendSession: async () => ({
      authenticated: true,
      isAdmin: false,
      authStatus: 'missing_admin_doc',
    }),
    fetchFirestoreAdminDoc: async () => ({ exists: false }),
    onStateChange: (patch) => Object.assign(state, patch),
  });

  coordinator.setRedirectError('Popup/redirect cancelled during Google account switch.');
  await coordinator.verifyUser({
    uid: 'shopper-1',
    email: 'shopper@eirvan.test',
    displayName: 'Shopper',
    emailVerified: true,
  });

  assert.equal(state.isAdminUser, false);
  assert.equal(state.adminAuthDiagnostic.status, 'missing_admin_doc');
  assert.match(state.adminAuthDiagnostic.message || '', /Popup\/redirect cancelled/);

  // Consumed once: subsequent retry clears prior one-time redirect banner
  await coordinator.retry();
  assert.equal(state.adminAuthDiagnostic.message, null);
});

test('6. Chunk recovery works when sessionStorage is blocked/throwing, prevents reload loops, and avoids duplicate reloads', async () => {
  // 6A. sessionStorage completely null -> 1 safe attempt, second blocked by in-memory guard
  {
    let swCalls = 0;
    let reloadCalls = 0;
    const recover = createChunkRecoveryHandler({
      storage: null,
      updateSW: async () => {
        swCalls += 1;
      },
      reload: () => {
        reloadCalls += 1;
      },
    });

    assert.equal(await recover({ preventDefault() {} }), true);
    assert.equal(swCalls, 1);
    assert.equal(reloadCalls, 1);

    assert.equal(await recover({ preventDefault() {} }), false);
    assert.equal(swCalls, 1);
    assert.equal(reloadCalls, 1);
  }

  // 6B. Throwing sessionStorage (SecurityError / QuotaExceededError) -> 1 safe attempt, second blocked
  {
    const hostileStorage = {
      getItem() {
        throw new Error('SecurityError: storage denied');
      },
      setItem() {
        throw new Error('QuotaExceededError');
      },
    };
    let swCalls = 0;
    let reloadCalls = 0;
    const recover = createChunkRecoveryHandler({
      storage: hostileStorage,
      updateSW: async () => {
        swCalls += 1;
      },
      reload: () => {
        reloadCalls += 1;
      },
    });

    assert.equal(await recover(), true);
    assert.equal(await recover(), false);
    assert.equal(swCalls, 1);
    assert.equal(reloadCalls, 1);

    // Direct helper check with explicit memoryGuard object
    const guard = { attempted: false };
    assert.equal(shouldAttemptChunkRecovery(hostileStorage, 1000, 15000, guard), true);
    assert.equal(shouldAttemptChunkRecovery(hostileStorage, 20000, 15000, guard), false);
  }

  // 6C. When updateSW(true) initiates navigation via onNeedReload or return true -> zero duplicate reload() calls
  {
    let reloadCount = 0;
    let initiated = false;
    const triggerSingleReload = () => {
      initiated = true;
      reloadCount += 1;
    };

    const recoverViaCallback = createChunkRecoveryHandler({
      storage: null,
      updateSW: async () => {
        // Simulate Workbox controlling -> onNeedReload firing triggerSingleReload()
        triggerSingleReload();
      },
      reload: triggerSingleReload,
      isReloadInitiated: () => initiated,
    });
    assert.equal(await recoverViaCallback(), true);
    assert.equal(reloadCount, 1);

    let explicitReloadCalls = 0;
    const recoverViaTrueFlag = createChunkRecoveryHandler({
      storage: null,
      updateSW: async () => true,
      reload: () => {
        explicitReloadCalls += 1;
      },
    });
    assert.equal(await recoverViaTrueFlag(), true);
    assert.equal(explicitReloadCalls, 0);
  }
});

test('7. Navbar search Escape handler restores focus to toggle without interfering with open dialogs', () => {
  const env = installBehavioralDomEnv();
  try {
    const mainEl = env.bodyEl.appendChild(new env.MockElement('main', 'main-content'));
    const toggleBtn = env.bodyEl.appendChild(new env.MockElement('button'));
    const searchInput = env.bodyEl.appendChild(new env.MockElement('input'));
    let isOpen = true;
    let prevented = false;

    searchInput.focus();
    assert.equal(document.activeElement, searchInput);

    // When modal dialog is open, Escape must NOT close search or steal focus
    const ignored = handleNavbarSearchKeyDown(
      { key: 'Escape', preventDefault() { prevented = true; } },
      {
        isOpen,
        hasModalOpen: () => true,
        closeSearch: () => {
          isOpen = false;
        },
        toggleButton: toggleBtn,
      }
    );
    assert.equal(ignored, false);
    assert.equal(isOpen, true);
    assert.equal(document.activeElement, searchInput);

    // When no modal is open and search popover is open, Escape closes and focuses toggleBtn
    const handled = handleNavbarSearchKeyDown(
      { key: 'Escape', preventDefault() { prevented = true; } },
      {
        isOpen,
        hasModalOpen: () => false,
        closeSearch: () => {
          isOpen = false;
        },
        toggleButton: toggleBtn,
      }
    );
    assert.equal(handled, true);
    assert.equal(prevented, true);
    assert.equal(isOpen, false);
    assert.equal(document.activeElement, toggleBtn);

    // When search is already closed, Escape does not touch activeElement inside main
    const shopLink = mainEl.appendChild(new env.MockElement('a'));
    shopLink.setAttribute('href', '/shop');
    shopLink.focus();
    const closedNoop = handleNavbarSearchKeyDown(
      { key: 'Escape', preventDefault() {} },
      {
        isOpen: false,
        hasModalOpen: () => false,
        closeSearch: () => {},
        toggleButton: toggleBtn,
      }
    );
    assert.equal(closedNoop, false);
    assert.equal(document.activeElement, shopLink);
  } finally {
    env.restore();
  }
});

test('8. Build artifacts verify unique manifest link, maskable 512x512 dimension match, font-brand-title CSS, and Stage 1 checksums', () => {
  const distDir = path.join(rootDir, 'dist');
  const distIndexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');

  // Exactly 1 <link rel="manifest"> in generated output
  const manifestMatches = distIndexHtml.match(/<link[^>]+rel=["']manifest["'][^>]*>/gi) || [];
  assert.equal(manifestMatches.length, 1, `Expected exactly 1 manifest link, found ${manifestMatches.length}`);

  // Maskable PNG pixel header matches 512x512 in both public/ and dist/ and manifest.webmanifest
  for (const rel of ['public/pwa-maskable-512x512.png', 'dist/pwa-maskable-512x512.png']) {
    const pngBuf = fs.readFileSync(path.join(rootDir, rel));
    assert.equal(pngBuf.readUInt32BE(16), 512, `${rel} width must be 512`);
    assert.equal(pngBuf.readUInt32BE(20), 512, `${rel} height must be 512`);
  }
  const manifestJson = JSON.parse(fs.readFileSync(path.join(distDir, 'manifest.webmanifest'), 'utf8'));
  const maskableEntry = manifestJson.icons.find((i) => i.purpose === 'maskable');
  assert.equal(maskableEntry?.src, '/pwa-maskable-512x512.png');
  assert.equal(maskableEntry?.sizes, '512x512');

  // Brand typography variable & utility emitted in generated CSS; --font-display eliminated
  const cssFile = fs.readdirSync(path.join(distDir, 'assets')).find((f) => f.endsWith('.css'));
  assert.ok(cssFile, 'Expected compiled CSS asset in dist/assets/');
  const cssContent = fs.readFileSync(path.join(distDir, 'assets', cssFile), 'utf8');
  assert.ok(cssContent.includes('--font-brand-title'), 'Expected --font-brand-title in built CSS');
  assert.ok(cssContent.includes('.font-brand-title'), 'Expected .font-brand-title utility in built CSS');
  assert.equal(distIndexHtml.includes('Cinzel'), true);
  assert.equal(
    fs.readFileSync(path.join(rootDir, 'src/components/Navbar.tsx'), 'utf8').includes('--font-display'),
    false
  );
  assert.equal(
    fs.readFileSync(path.join(rootDir, 'src/components/Footer.tsx'), 'utf8').includes('--font-display'),
    false
  );

  // All 6 Stage 1 original JPGs retain exact checksums between public/ and dist/
  const expectedChecksums = {
    'kashmiri_mamra_almonds_1796730536864.jpg': 'daaa380ed4ab6378c920bb4b7de44fd5e672d42d90685ec5642b56f700a6cdbc',
    'madinah_ajwa_dates_1796730537259.jpg': 'fda369b0670936ed51e46b4e64afd857fb40c60bc6f57fdad43a4b8bde7d50fe',
    'balochistan_chilgoza_pines_1796730537283.jpg': '74bbda68ac355139fdd740d7866e131af00d9381cd8f27a03236b8067ac2c865',
    'gilgit_walnut_kernels_1796730537329.jpg': '966701053cd28438e2583fe900b148b14491e2ce5ac0a50fc7602769c25b573f',
    'pinewood_gift_chest_1796730537579.jpg': '32fcf216a510f58839c620258119cb2e8ffcd0db47051819dc8afa444ae5333f',
    'cashews_pistachios_roast_1796730538608.jpg': '0e522c39c6751a63434fa49f389cb8a02868ac881cac051fd80a8a1f375b5b13',
  };
  for (const [file, hash] of Object.entries(expectedChecksums)) {
    const pubHash = crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(rootDir, 'public/assets/images', file)))
      .digest('hex');
    const distHash = crypto
      .createHash('sha256')
      .update(fs.readFileSync(path.join(distDir, 'assets/images', file)))
      .digest('hex');
    assert.equal(pubHash, hash, `Public Stage 1 JPG checksum changed: ${file}`);
    assert.equal(distHash, hash, `Dist Stage 1 JPG checksum mismatch: ${file}`);
  }
});
