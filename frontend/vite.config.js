import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'icons/*.png'],
      manifest: {
        name: 'Hospitality Hub — Management System',
        short_name: 'Hospitality Hub',
        description: 'Hotel, restaurant, and delivery management system',
        theme_color: '#080C17',
        background_color: '#080C17',
        display: 'standalone',
        orientation: 'any',
        scope: '/hospitality-management/public/',
        start_url: '/hospitality-management/public/',
        id: '/hospitality-management/public/',
        categories: ['business', 'hospitality', 'productivity'],
        icons: [
          {
            src: 'icons/icon-48.png',
            sizes: '48x48',
            type: 'image/png',
          },
          {
            src: 'icons/icon-72.png',
            sizes: '72x72',
            type: 'image/png',
          },
          {
            src: 'icons/icon-96.png',
            sizes: '96x96',
            type: 'image/png',
          },
          {
            src: 'icons/icon-144.png',
            sizes: '144x144',
            type: 'image/png',
          },
          {
            src: 'icons/icon-192.png',
            sizes: '192x192',
            type: 'image/png',
          },
          {
            src: 'icons/icon-512.png',
            sizes: '512x512',
            type: 'image/png',
          },
          {
            src: 'icons/icon-maskable-192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: 'icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2}'],
        globIgnores: ['**/api.php', '**/images/**'],
        navigateFallback: 'index.html',
        navigateFallbackDenylist: [/^\/api\.php/],
        runtimeCaching: [
          {
            // Google Fonts stylesheets — network-first
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'google-fonts-stylesheets',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            // Google Fonts webfonts — cache-first (versioned by Google)
            urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-webfonts',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            // App images — cache-first
            urlPattern: /\.(png|jpg|jpeg|gif|webp|avif)$/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'app-images',
              expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            // API calls — network-only (NEVER cache live data)
            urlPattern: /\/api\.php$/i,
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: {
        enabled: true,
        type: 'module',
      },
    }),
  ],
  // The SPA is served from the XAMPP web root /hospitality-management/public/.
  // Build directly into that folder so opening the app root loads the React app.
  base: '/hospitality-management/public/',
  build: {
    outDir: '../public',
    emptyOutDir: false,
  },
  server: {
    host: true,
    proxy: {
      '/hospitality-management/public/api.php': {
        target: 'http://localhost',
        changeOrigin: true,
      },
      '/hospitality-management/public/index.php': {
        target: 'http://localhost',
        changeOrigin: true,
      }
    },
  },
})
