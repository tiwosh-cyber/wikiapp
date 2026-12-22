import { defineConfig } from 'vite'

// Local dev only: same-origin /api like the Vercel rewrite (hypothesis H1).
export default defineConfig({ server: { proxy: { '/api': 'http://127.0.0.1:8000' } } })
