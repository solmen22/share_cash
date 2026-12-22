import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // /api で始まる通信を API サーバーに転送する。画面と API が同じアドレスに見えるため、
    // スマホから npm run dev -- --host で開いた場合も API を呼び出せる
    proxy: {
      '/api': 'http://localhost:8000',
    },
  },
})
