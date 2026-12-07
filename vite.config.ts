import { defineConfig } from 'vitest/config';
import { appCommit, appVersion } from './scripts/build-info.mjs';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_COMMIT__: JSON.stringify(appCommit),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png'],
      manifest: {
        name: 'Kalos',
        short_name: 'Kalos',
        description: 'Registro allenamenti: programma, serie, record e grafici.',
        lang: 'it',
        start_url: '/',
        display: 'standalone',
        background_color: '#0b0b0d',
        theme_color: '#0b0b0d',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // webp: la foto di sfondo (ticket 33), anche offline
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2,webp}'],
        // busti per livello (ticket 45): 20 file, uno solo in uso. Nella cache dell'app entra solo Base, quello di chi
        // comincia (anche senza rete); gli altri si scaricano quando servono e da lì restano (runtimeCaching qui sotto).
        // StaleWhileRevalidate e non CacheFirst: i nomi non cambiano quando un'immagine si rifà (o si scambiano Notte e
        // Marmo), così la volta dopo arriva quella nuova.
        globIgnores: ['**/node_modules/**/*', 'avatar/*-notte-*.webp', 'avatar/*-marmo-*.webp', 'avatar/intermedio-*.webp'],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === self.location.origin && url.pathname.startsWith('/avatar/'),
            handler: 'StaleWhileRevalidate',
            options: { cacheName: 'busti', expiration: { maxEntries: 30 } },
          },
        ],
        navigateFallback: '/index.html',
      },
    }),
  ],
  test: {
    environment: 'node',
    // le sessioni parallele lavorano in .claude/worktrees: i loro test non sono quelli di questa copia
    exclude: ['**/node_modules/**', '**/dist/**', '.claude/**'],
  },
});
