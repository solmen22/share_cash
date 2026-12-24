import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // /api で始まる通信を API サーバーに転送する。画面と API が同じアドレスに見えるため、
    // スマホから npm run dev -- --host で開いた場合も API を呼び出せ、ログインの Cookie も送られる。
    // changeOrigin: false で、ブラウザが開いたアドレス（Host）をそのまま API サーバーに伝える。
    // API サーバーは、状態を変える要求の Origin がこの Host と一致するかを確かめる
    proxy: {
      '/api': { target: 'http://localhost:8000', changeOrigin: false },
    },
  },
})
