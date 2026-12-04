/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// En développement, Vite redirige /api, /sanctum et /storage vers Laravel (port 8000).
// Le navigateur voit donc une seule origine : les cookies de session et la protection CSRF fonctionnent simplement.
const backend = process.env.VITE_BACKEND_URL ?? 'http://localhost:8000'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': backend,
      '/sanctum': backend,
      '/storage': backend,
    },
  },
  preview: {
    port: 4173,
    proxy: {
      '/api': backend,
      '/sanctum': backend,
      '/storage': backend,
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Bibliothèques lourdes dans des fichiers séparés (chargement plus rapide)
        manualChunks(id: string) {
          if (id.includes('recharts') || id.includes('d3-')) return 'charts'
          // Lecteur de codes (scan caméra) : chargé seulement quand on ouvre la caméra
          if (id.includes('barcode-detector') || id.includes('zxing-wasm')) return 'scanner'
          if (id.includes('node_modules')) return 'vendor'
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
