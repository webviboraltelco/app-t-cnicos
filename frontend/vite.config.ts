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
  server: {
    port: 5173,
    strictPort: true, // si el 5173 está ocupado, falla en vez de cambiar de puerto en silencio
    proxy: {
      // todo lo que empiece por /api se reenvía al backend
      '/api': {
        target: 'http://localhost:4000',
      },
    },
  },
})