import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { appBuiltAt, appCommit, appVersion } from './scripts/build-info.mjs';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * /version.json: la build che sta sul server. L'app la legge in Account per dire se quella sul telefono è aggiornata
 * (src/app/version.ts). Non entra nella cache dell'app (non è tra i globPatterns): arriva sempre dalla rete.
 */
const versionFile = (): Plugin => {
  const body = JSON.stringify({ version: appVersion, commit: appCommit, builtAt: appBuiltAt });
  return {
    name: 'kalos-version',
    configureServer(server) {
      server.middlewares.use('/version.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Cache-Control', 'no-store');
        res.end(body);
      });
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'version.json', source: body });
    },
  };
};

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_COMMIT__: JSON.stringify(appCommit),
    __APP_BUILT__: JSON.stringify(appBuiltAt),
  },
  plugins: [
    react(),
    versionFile(),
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
