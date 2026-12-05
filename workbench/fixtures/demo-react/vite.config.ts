import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  cacheDir: '../../node_modules/.vite-fixture',
  server: {
    host: '127.0.0.1',
    port: 5179,
    strictPort: true,
    hmr: false
  }
})
