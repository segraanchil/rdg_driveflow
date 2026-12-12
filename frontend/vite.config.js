import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'

// The version shown on the site and in Admin comes from package.json (bump it on every release).
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf-8'))

// https://vitejs.dev/config/
export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // Off in dev so testing never shows stale cached screens; the production build still installs it.
      devOptions: { enabled: false },
      includeAssets: ['icons/favicon-32.png', 'icons/favicon-64.png', 'icons/favicon-dark-64.png', 'icons/apple-touch-icon.png', 'brand/logo-black.png', 'brand/logo-white.png'],
      manifest: {
        name: 'RDG DriveFlow',
        short_name: 'DriveFlow',
        description: 'RDG Car Deals & Services — dealership management & virtual showroom',
        theme_color: '#141414',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Never cache API calls in the service worker — reservations,
        // inventory, and auth state must always hit the network.
        // On a live server the API, files and the site share one domain, so links
        // to /storage (photos, PDFs) and /sanctum must reach the server too.
        navigateFallbackDenylist: [/^\/api/, /^\/storage/, /^\/sanctum/],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/.*\/api\//,
            handler: 'NetworkOnly',
          },
        ],
      },
    }),
  ],
  server: {
    port: 5173,
    // Explicit host avoids relying on how this machine resolves "localhost"
    // (IPv4 vs IPv6) — bind every interface so 127.0.0.1 and ::1 both work.
    host: true,
  },
})
