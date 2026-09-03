import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // The SPA is served from the XAMPP web root /hospitality-management/public/.
  // Build directly into that folder so opening the app root loads the React app.
  base: '/hospitality-management/public/',
  build: {
    outDir: '../public',
    emptyOutDir: false,
  },
  server: {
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
