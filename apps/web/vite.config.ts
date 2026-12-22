/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Trình duyệt chỉ thấy một origin nên không cần CORS (03-architecture mục 2)
    // `vite preview` dùng lại proxy này; E2E trỏ sang API riêng qua API_PROXY_TARGET
    proxy: {
      '/api': process.env['API_PROXY_TARGET'] ?? 'http://localhost:3000',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    passWithNoTests: true,
  },
})
