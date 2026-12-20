import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';
import { BrowserRouter } from 'react-router-dom';
import { createChunkRecoveryHandler } from './utils/swUpdateStrategy';

// Register service worker in production (skipping dev and Cloud Run preview hosts behind auth redirects)
const isPreviewHost =
  typeof window !== 'undefined' && window.location.hostname.endsWith('.run.app');

if (import.meta.env.PROD && !isPreviewHost) {
  let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | undefined;
  let swRegistration: ServiceWorkerRegistration | undefined;
  let waitingUpdateAvailable = false;
  let reloadInitiated = false;

  const triggerSingleReload = () => {
    if (reloadInitiated) return;
    reloadInitiated = true;
    window.location.reload();
  };

  updateSWFn = registerSW({
    immediate: true,
    onNeedRefresh() {
      // Keep waiting SW queued cleanly until next reload/navigation or chunk preload recovery
      waitingUpdateAvailable = true;
    },
    onNeedReload() {
      triggerSingleReload();
    },
    onRegisteredSW(_swUrl, registration) {
      swRegistration = registration;
      if (registration?.waiting) {
        waitingUpdateAvailable = true;
      }
      if (registration) {
        setInterval(() => {
          void registration.update();
        }, 60 * 60 * 1000);
      }
    },
  });

  if (typeof window !== 'undefined') {
    const handlePreloadError = createChunkRecoveryHandler({
      updateSW: async (reloadPage) => {
        if (!updateSWFn) return false;
        await updateSWFn(reloadPage);
        return reloadInitiated;
      },
      reload: triggerSingleReload,
      isReloadInitiated: () => reloadInitiated,
      hasPendingUpdate: () => waitingUpdateAvailable || Boolean(swRegistration?.waiting),
    });
    window.addEventListener('vite:preloadError', (event) => {
      void handlePreloadError(event);
    });
  }
} else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  void navigator.serviceWorker.getRegistrations().then((registrations) => {
    for (const registration of registrations) {
      void registration.unregister();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>
);
