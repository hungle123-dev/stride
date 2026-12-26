// Ngắt mạch: cổng ngoài hỏng liên tiếp thì thôi gọi một lúc, khỏi chờ hết hạn từng lần.

const FAILURES_TO_OPEN = 5
export const CIRCUIT_COOLDOWN_MS = 5 * 60_000

export interface Circuit {
  failures: number
  openedAt: Date | null
}

export const CLOSED_CIRCUIT: Circuit = { failures: 0, openedAt: null }

export function isCircuitOpen({ openedAt }: Circuit, now: Date): boolean {
  return openedAt !== null && now.getTime() - openedAt.getTime() < CIRCUIT_COOLDOWN_MS
}

/**
 * Trạng thái sau một lần gọi. Một lần được là đóng hẳn. Hết thời gian nghỉ mà lần thử đầu vẫn
 * hỏng thì mở lại ngay, vì số lần hỏng chưa được xoá.
 */
export function afterCall({ failures }: Circuit, succeeded: boolean, now: Date): Circuit {
  if (succeeded) return CLOSED_CIRCUIT
  const next = failures + 1
  return { failures: next, openedAt: next >= FAILURES_TO_OPEN ? now : null }
}
