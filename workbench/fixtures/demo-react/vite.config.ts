import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const pmProxy = {
  '/__pm': {
    target: 'http://127.0.0.1:5174',
    changeOrigin: false
  }
}

export default defineConfig({
  plugins: [react()],
  cacheDir: '../../node_modules/.vite-fixture',
  server: {
    host: '127.0.0.1',
    port: 5179,
    strictPort: true,
    hmr: false,
    proxy: pmProxy
  },
  preview: {
    host: '127.0.0.1',
    port: 5180,
    strictPort: true,
    proxy: pmProxy
  }
})
