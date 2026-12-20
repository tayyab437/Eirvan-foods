import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { fileURLToPath } from 'url';

export default defineConfig(({ command }) => {
  if (command === 'build') {
    process.env.NODE_ENV = 'production';
  }
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: [],
        manifest: {
          id: '/',
          name: 'Eirvan Foods® - Natural Goodness',
          short_name: 'Eirvan Foods',
          description: 'Premium single-origin dry fruits, wholesome nuts, stone-ground powders, and artisan gift hampers.',
          theme_color: '#0F354D',
          background_color: '#FAF7F1',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          skipWaiting: false,
          clientsClaim: false,
          cleanupOutdatedCaches: true,
          navigateFallbackDenylist: [/\/api\//],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: [
            '**/pwa-*.png',
            '**/assets/images/**',
            '**/assets/AdminDashboard-*.js',
            '**/assets/AiImageStudio-*.js',
            '**/assets/AiSommelierChat-*.js',
            '**/assets/BlogView-*.js',
            '**/assets/CartDrawer-*.js',
            '**/assets/CheckoutView-*.js',
            '**/assets/CustomMixBuilder-*.js',
            '**/assets/GiftBoxBuilder-*.js',
            '**/assets/GiftWizard-*.js',
            '**/assets/OrderTrackingView-*.js',
            '**/assets/ProductPageView-*.js',
            '**/assets/ShopView-*.js',
            '**/assets/WhatsAppButton-*.js',
            '**/assets/WholesaleForm-*.js',
            '**/assets/WishlistDrawer-*.js',
          ],
          runtimeCaching: [
            {
              urlPattern: /\/api\//i,
              handler: 'NetworkOnly',
              method: 'GET',
            },
            {
              urlPattern: /\/api\//i,
              handler: 'NetworkOnly',
              method: 'POST',
            },
            {
              urlPattern: /\/api\//i,
              handler: 'NetworkOnly',
              method: 'PUT',
            },
            {
              urlPattern: /\/api\//i,
              handler: 'NetworkOnly',
              method: 'PATCH',
            },
            {
              urlPattern: /\/api\//i,
              handler: 'NetworkOnly',
              method: 'DELETE',
            },
            {
              urlPattern: /^https:\/\/(?:firestore|identitytoolkit|securetoken)\.googleapis\.com\/.*/i,
              handler: 'NetworkOnly',
              method: 'GET',
            },
            {
              urlPattern: /^https:\/\/(?:firestore|identitytoolkit|securetoken)\.googleapis\.com\/.*/i,
              handler: 'NetworkOnly',
              method: 'POST',
            },
            {
              urlPattern: /^\/assets\/.*\.(?:js|css)$/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'lazy-assets-cache',
                expiration: { maxEntries: 80, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^\/assets\/images\/.*\.(?:webp|jpe?g|png|avif)$/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'storefront-images-cache',
                expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^\/uploads\/products\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'product-uploads-cache',
                expiration: { maxEntries: 120, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-stylesheets',
                expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-webfonts',
                expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
            {
              // Cache Firebase Auth iframe and configurations
              urlPattern: /^https:\/\/.*\.firebaseapp\.com\/.*\/iframe\.js.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'firebase-auth-cache',
                expiration: { maxEntries: 5, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] },
              },
            },
          ],
        },
        devOptions: {
          enabled: false,
          type: 'module',
        },
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('.', import.meta.url)),
      },
    },
    build: {
      sourcemap: false,
      rollupOptions: {
        output: {
          // Allow Vite to perform natural code splitting for better tree-shaking and reduced unused JS
        },
      },
      chunkSizeWarningLimit: 1000,
    },
    server: {
      // HMR is disabled in AI Studio environment to prevent WebSocket disconnection errors in iframe
      hmr: false,
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      // Ensure the server port matches the environment's expectation
      port: 3000,
      strictPort: true,
    },
  };
});
