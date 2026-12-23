import { defineConfig } from 'vitest/config'

// Chỉ unit test, cho Stryker (INF-20): mỗi đột biến chạy lại bộ test, nên không kéo theo
// integration test cần Docker. models/ là hàm thuần nên unit test đủ để giết đột biến.
export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.ts'],
    setupFiles: ['tests/support/test-env.ts'],
  },
})
