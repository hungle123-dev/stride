// Mutation testing trên models/ (INF-20, 07-test-plan mục 5): điểm dưới 70% thì lệnh thoát lỗi.
// Chạy bằng `pnpm --filter api test:mutation`; CI chạy hằng tuần, không chặn PR.
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'vitest-unit.config.ts' },
  mutate: ['src/models/**/*.ts'],
  coverageAnalysis: 'perTest',
  thresholds: { high: 85, low: 70, break: 70 },
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  tempDirName: '.stryker-tmp',
  concurrency: 2,
}
