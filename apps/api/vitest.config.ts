import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // NFR-08: services/, repositories/ và models/ phải có ≥ 80% dòng và nhánh; đo trên cả unit lẫn integration
    coverage: {
      provider: 'v8',
      include: ['src/{modules/*,shared}/{services,repositories,models}/**'],
      reporter: ['text-summary', 'text'],
      thresholds: { lines: 80, branches: 80 },
    },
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
          globalSetup: ['tests/support/postgres-container.ts', 'tests/support/redis-container.ts'],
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
