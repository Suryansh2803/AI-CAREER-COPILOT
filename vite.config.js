import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
      },
      // Google redirects to <CLIENT_URL>/auth/google/callback.
      // Forward it to the backend OAuth handler instead of the SPA.
      '/auth/google/callback': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path.replace(/^\/auth\/google\/callback/, '/api/auth/google/callback'),
      },
    },
  },
})
