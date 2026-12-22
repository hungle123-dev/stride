import { defineConfig, devices } from '@playwright/test'
import { WEB_URL } from './support/config.ts'

const ci = process.env['CI'] === 'true'

// docs/07-test-plan.md mục 4.5. Chạy bằng `pnpm e2e` ở thư mục gốc: build, rồi run.ts dựng
// database, API, web (support/stack.ts) và gọi Playwright.
export default defineConfig({
  testDir: 'tests',
  // Các hành trình dùng chung một database và tồn kho, chạy song song thì giành hàng của nhau
  workers: 1,
  forbidOnly: ci,
  // Không thử lại: hành trình lỗi lúc được lúc không là lỗi cần sửa, không phải để che
  retries: 0,
  timeout: 60_000,
  reporter: ci ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: WEB_URL,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
