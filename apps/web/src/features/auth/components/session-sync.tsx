import { useSessionSync } from '@/features/auth/api/use-session.ts'

/** Gắn một lần cạnh router: nối phiên vào cache (xem `useSessionSync`). Không vẽ gì. */
export function SessionSync() {
  useSessionSync()
  return null
}
