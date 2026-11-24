import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // host 127.0.0.1: solo este equipo, y accesible tanto por localhost como por 127.0.0.1 (antes solo escuchaba en IPv6 ::1)
  server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy: { '/api': 'http://127.0.0.1:8000' } },
})
