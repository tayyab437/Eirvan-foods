import React, { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]:not([tabindex="-1"])',
  'button:not([disabled]):not([tabindex="-1"])',
  'input:not([disabled]):not([type="hidden"]):not([tabindex="-1"])',
  'select:not([disabled]):not([tabindex="-1"])',
  'textarea:not([disabled]):not([tabindex="-1"])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

interface ActiveDialogEntry {
  id: symbol;
  getContainer: () => HTMLElement | null;
}

const activeDialogStack: ActiveDialogEntry[] = [];

export function getTopDialogId(): symbol | null {
  return activeDialogStack.length > 0 ? activeDialogStack[activeDialogStack.length - 1].id : null;
}

export function hasOpenDialog(): boolean {
  return activeDialogStack.length > 0;
}

export function getOpenDialogCount(): number {
  return activeDialogStack.length;
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => el.offsetParent !== null || el.getClientRects().length > 0
  );
}

function isBodyElement(el: unknown): boolean {
  if (!el || typeof document === 'undefined') return false;
  return el === document.body || (el as { tagName?: string }).tagName === 'BODY';
}

function focusElementSafely(el: HTMLElement | null): boolean {
  if (!el || isBodyElement(el) || typeof el.focus !== 'function') {
    return false;
  }
  if (!el.isConnected) {
    return false;
  }
  if (
    typeof el.hasAttribute === 'function' &&
    typeof el.setAttribute === 'function' &&
    !el.hasAttribute('tabindex') &&
    el.tagName !== 'A' &&
    el.tagName !== 'BUTTON' &&
    el.tagName !== 'INPUT' &&
    el.tagName !== 'SELECT' &&
    el.tagName !== 'TEXTAREA'
  ) {
    el.setAttribute('tabindex', '-1');
  }
  el.focus({ preventScroll: true });
  return true;
}

function focusInsideContainer(container: HTMLElement): boolean {
  const autoFocusEl = container.querySelector<HTMLElement>('[data-autofocus="true"]');
  if (autoFocusEl && focusElementSafely(autoFocusEl)) {
    return true;
  }
  const focusable = getFocusableElements(container);
  if (focusable.length > 0 && focusElementSafely(focusable[0])) {
    return true;
  }
  return focusElementSafely(container);
}

function resolveFallbackFocusTarget(): HTMLElement | null {
  if (typeof document === 'undefined') return null;

  if (typeof document.getElementById === 'function') {
    const mainContent = document.getElementById('main-content');
    if (mainContent && mainContent.isConnected && !isBodyElement(mainContent)) {
      return mainContent;
    }
  }

  if (typeof document.querySelector === 'function') {
    const fallback = document.querySelector<HTMLElement>(
      'main, [role="main"], h1, header a[href], header button:not([disabled])'
    );
    if (fallback && fallback.isConnected && !isBodyElement(fallback)) {
      return fallback;
    }
  }

  return null;
}

/**
 * Manages modal/drawer keyboard accessibility:
 * - Tracks open dialog stacking order so only the topmost modal responds to Escape/Tab
 * - Moves focus inside container strictly on open without stealing focus on state updates
 * - Traps Tab / Shift+Tab within topmost container
 * - Restores focus strictly on close or unmount while open, with safe #main-content fallback
 */
export function useDialogFocus(
  isOpen: boolean,
  containerRef: React.RefObject<HTMLElement | null>,
  onClose?: () => void,
  disabled = false
): void {
  const onCloseRef = useRef(onClose);
  const disabledRef = useRef(disabled);

  onCloseRef.current = onClose;
  disabledRef.current = disabled;

  useEffect(() => {
    if (!isOpen) return;

    const dialogId = Symbol('dialog');
    const container = containerRef.current;
    activeDialogStack.push({
      id: dialogId,
      getContainer: () => containerRef.current || container,
    });

    const previouslyFocused =
      typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    const rafId =
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(() => {
            if (getTopDialogId() !== dialogId) return;
            const currentContainer = containerRef.current || container;
            if (!currentContainer) return;
            if (currentContainer.contains(document.activeElement)) return;
            focusInsideContainer(currentContainer);
          })
        : 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (getTopDialogId() !== dialogId) return;

      if (e.key === 'Escape') {
        if (onCloseRef.current && !disabledRef.current) {
          e.preventDefault();
          e.stopPropagation();
          onCloseRef.current();
        }
        return;
      }

      const currentContainer = containerRef.current || container;
      if (e.key === 'Tab' && currentContainer) {
        const focusable = getFocusableElements(currentContainer);
        if (focusable.length === 0) {
          e.preventDefault();
          focusElementSafely(currentContainer);
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || active === first || !currentContainer.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (!active || active === last || !currentContainer.contains(active)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      if (typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(rafId);
      }
      window.removeEventListener('keydown', handleKeyDown);

      const idx = activeDialogStack.findIndex((entry) => entry.id === dialogId);
      if (idx !== -1) {
        activeDialogStack.splice(idx, 1);
      }

      const remainingTop =
        activeDialogStack.length > 0 ? activeDialogStack[activeDialogStack.length - 1] : null;
      if (remainingTop) {
        const topContainer = remainingTop.getContainer();
        const activeEl =
          typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;

        // Never steal focus from a remaining top/newly opened dialog
        if (topContainer && activeEl && topContainer !== container && topContainer.contains(activeEl)) {
          return;
        }

        if (
          previouslyFocused &&
          previouslyFocused.isConnected &&
          !isBodyElement(previouslyFocused) &&
          (!topContainer || topContainer.contains(previouslyFocused)) &&
          focusElementSafely(previouslyFocused)
        ) {
          return;
        }

        if (topContainer && topContainer !== container) {
          focusInsideContainer(topContainer);
        }
        return;
      }

      const activeEl =
        typeof document !== 'undefined' ? (document.activeElement as HTMLElement | null) : null;
      if (
        activeEl &&
        !isBodyElement(activeEl) &&
        typeof activeEl.closest === 'function' &&
        activeEl.closest('[role="dialog"], [role="alertdialog"]') &&
        (!container || !container.contains(activeEl))
      ) {
        return;
      }

      if (
        previouslyFocused &&
        previouslyFocused.isConnected &&
        !isBodyElement(previouslyFocused) &&
        focusElementSafely(previouslyFocused)
      ) {
        return;
      }

      const fallbackTarget = resolveFallbackFocusTarget();
      if (fallbackTarget) {
        focusElementSafely(fallbackTarget);
      }
    };
  }, [isOpen, containerRef]);
}

