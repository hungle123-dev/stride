import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['tests/unit/**/*.test.ts'],
          setupFiles: ['tests/support/test-env.ts'],
        },
      },
      {
        test: {
          name: 'integration',
          include: ['tests/integration/**/*.int.test.ts'],
          globalSetup: ['tests/support/postgres-container.ts'],
          setupFiles: ['tests/support/test-env.ts'],
          // Mọi file dùng chung một database và TRUNCATE ở beforeEach, nên chạy lần lượt từng file.
          fileParallelism: false,
          // Khởi động container và chạy migration mất vài giây.
          hookTimeout: 120_000,
          testTimeout: 30_000,
        },
      },
    ],
  },
})
