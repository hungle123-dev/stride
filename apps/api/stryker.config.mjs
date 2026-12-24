// Mutation testing trên các thư mục models/ (INF-20, 07-test-plan mục 5): điểm dưới 80% thì lệnh thoát lỗi.
// Chạy bằng `pnpm --filter api test:mutation`; CI chạy hằng tuần, không chặn PR.
/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'vitest-unit.config.ts' },
  mutate: ['src/{modules/*,shared}/models/**/*.ts'],
  coverageAnalysis: 'perTest',
  // INF-23 nâng từ 70 lên 80 khi điểm đạt 89,93%, để điểm không tụt lại
  thresholds: { high: 90, low: 80, break: 80 },
  reporters: ['clear-text', 'progress', 'html'],
  htmlReporter: { fileName: 'reports/mutation/index.html' },
  tempDirName: '.stryker-tmp',
  concurrency: 2,
}
