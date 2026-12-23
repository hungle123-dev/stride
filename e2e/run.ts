import { spawnSync } from 'node:child_process'
import { startStack } from './support/stack.ts'

// Dựng môi trường ở tiến trình này rồi mới chạy Playwright, vì nạp Testcontainers qua bộ nạp
// của Playwright (globalSetup) làm Node 22 báo "Unexpected module status".
// Tham số dòng lệnh chuyển thẳng cho Playwright: `pnpm e2e --headed`, `pnpm e2e -g "E2E-1"`.
const stack = await startStack()
let status = 1
try {
  const result = spawnSync('pnpm', ['exec', 'playwright', 'test', ...process.argv.slice(2)], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
    env: { ...process.env, E2E_MAILPIT_URL: stack.mailpitUrl },
  })
  status = result.status ?? 1
} finally {
  await stack.stop()
}
process.exit(status)
