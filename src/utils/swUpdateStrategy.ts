export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export interface MemoryRecoveryGuard {
  attempted: boolean;
}

export const CHUNK_RECOVERY_STORAGE_KEY = 'eirvan_chunk_recovery_ts';
export const CHUNK_RECOVERY_COOLDOWN_MS = 15_000;

const defaultMemoryGuard: MemoryRecoveryGuard = { attempted: false };

export function getSafeSessionStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.sessionStorage) {
      return window.sessionStorage;
    }
  } catch {
    // sessionStorage unavailable
  }
  return null;
}

function consumeMemoryGuard(guard: MemoryRecoveryGuard): boolean {
  if (guard.attempted) {
    return false;
  }
  guard.attempted = true;
  return true;
}

export function shouldAttemptChunkRecovery(
  storage: StorageLike | null,
  nowMs: number = Date.now(),
  cooldownMs: number = CHUNK_RECOVERY_COOLDOWN_MS,
  memoryGuard: MemoryRecoveryGuard = defaultMemoryGuard
): boolean {
  if (!storage) {
    return consumeMemoryGuard(memoryGuard);
  }
  try {
    const raw = storage.getItem(CHUNK_RECOVERY_STORAGE_KEY);
    if (raw) {
      const prevTs = Number(raw);
      if (Number.isFinite(prevTs) && nowMs - prevTs < cooldownMs) {
        return false;
      }
    }
    storage.setItem(CHUNK_RECOVERY_STORAGE_KEY, String(nowMs));
    return true;
  } catch {
    return consumeMemoryGuard(memoryGuard);
  }
}

export interface ChunkRecoveryOptions {
  updateSW?: (reloadPage?: boolean) => Promise<boolean | void>;
  reload?: () => void;
  isReloadInitiated?: () => boolean;
  hasPendingUpdate?: () => boolean;
  fallbackWaitMs?: number;
  storage?: StorageLike | null;
  now?: () => number;
  cooldownMs?: number;
}

export function createChunkRecoveryHandler(options: ChunkRecoveryOptions = {}) {
  const {
    updateSW,
    reload = () => {
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    },
    isReloadInitiated,
    hasPendingUpdate,
    fallbackWaitMs = 1_500,
    now = () => Date.now(),
    cooldownMs = CHUNK_RECOVERY_COOLDOWN_MS,
  } = options;

  const hasExplicitStorage = 'storage' in options;
  const memoryGuard: MemoryRecoveryGuard = { attempted: false };
  let recoveryInFlight = false;
  let reloadDispatched = false;

  const invokeReloadOnce = (): boolean => {
    if (reloadDispatched || isReloadInitiated?.()) {
      return false;
    }
    reloadDispatched = true;
    reload();
    return true;
  };

  return async function handlePreloadError(event?: { preventDefault?: () => void }): Promise<boolean> {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }

    if (recoveryInFlight) {
      return false;
    }

    const resolvedStorage = hasExplicitStorage ? (options.storage ?? null) : getSafeSessionStorage();
    if (!shouldAttemptChunkRecovery(resolvedStorage, now(), cooldownMs, memoryGuard)) {
      return false;
    }

    recoveryInFlight = true;
    let navigationInitiated = false;

    try {
      if (typeof updateSW === 'function') {
        const result = await updateSW(true);
        if (result === true) {
          navigationInitiated = true;
        }
      }
    } catch {
      // Fall through to guarded single reload below if navigation has not started
    }

    if (navigationInitiated || isReloadInitiated?.()) {
      return true;
    }

    if (hasPendingUpdate?.() && fallbackWaitMs > 0) {
      await new Promise<void>((resolve) => {
        setTimeout(resolve, fallbackWaitMs);
      });
    }

    invokeReloadOnce();
    return true;
  };
}
