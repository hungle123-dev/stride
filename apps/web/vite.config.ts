/// <reference types="vitest/config" />
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // `@/` trỏ vào src/, khớp `paths` của tsconfig.app.json (ADR-0016)
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    // Trình duyệt chỉ thấy một origin nên không cần CORS (03-architecture mục 2)
    // `vite preview` dùng lại proxy này; E2E trỏ sang API riêng qua API_PROXY_TARGET
    proxy: {
      '/api': process.env['API_PROXY_TARGET'] ?? 'http://localhost:3000',
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['src/testing/setup.ts'],
    // Test đầu tiên của trang tải riêng chờ biên dịch (testing/setup.ts); 5 giây mặc định quá sát
    testTimeout: 15_000,
    passWithNoTests: true,
  },
})
