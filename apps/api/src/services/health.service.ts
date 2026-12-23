import { pingDatabase } from '../repositories/health.repository.ts'

// docs/08-operations.md mục 5: database phải trả lời `SELECT 1` trong 1 giây.
const READINESS_TIMEOUT_MS = 1000

/** true nếu database trả lời kịp; không ném lỗi. */
// `ping` truyền vào được để test hết giờ chắc chắn: đua với một SELECT thật thì kết quả tuỳ máy
export async function isDatabaseReady(
  timeoutMs = READINESS_TIMEOUT_MS,
  ping: () => Promise<unknown> = pingDatabase,
): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined
  const timeout = new Promise<false>((resolve) => {
    timer = setTimeout(() => resolve(false), timeoutMs)
  })
  const query = ping().then(
    () => true,
    () => false,
  )
  try {
    return await Promise.race([query, timeout])
  } finally {
    clearTimeout(timer)
  }
}
