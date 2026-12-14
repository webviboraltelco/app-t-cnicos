// archivo: frontend/vite.config.ts
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react()],
  optimizeDeps: {
    // MapLibre carga su Web Worker desde su propia carpeta (dist/).
    // Si Vite lo reempaqueta, lo mueve de lugar y el worker no se encuentra.
    exclude: ['maplibre-gl'],
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
      },
    },
  },
})