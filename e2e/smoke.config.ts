import { defineConfig, devices } from '@playwright/test'

const ci = process.env['CI'] === 'true'

// INF-31: hành trình chỉ đọc trên bản đã deploy (docs/07-test-plan.md mục 4.6). Không dựng gì
// như run.ts: chạy thẳng vào trang thật, job `smoke` của workflow Deploy gọi sau mỗi lần deploy.
export default defineConfig({
  testDir: 'smoke',
  workers: 1,
  forbidOnly: ci,
  // Khác E2E trên máy: request đi qua Internet, Cloudflare, VPS ngay sau lúc container khởi động
  // lại, nên cho thử lại một lần. Lỗi cả hai lần mới là bản deploy hỏng.
  retries: ci ? 1 : 0,
  timeout: 60_000,
  reporter: ci ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: process.env['SMOKE_URL'] ?? 'https://stride.huzgle.me',
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
})
