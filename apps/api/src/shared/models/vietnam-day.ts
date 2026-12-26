export const DAY_MS = 24 * 60 * 60 * 1000

/** Việt Nam dùng UTC+7 quanh năm, không có giờ mùa hè (ngày của đơn, bộ lọc ngày ở trang quản trị). */
export const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000

/**
 * Khoảng thời gian của các ngày lịch `from` → `to` (YYYY-MM-DD) theo giờ Việt Nam, có cả ngày `to`.
 * Không có giờ mùa hè nên cộng cố định 24 giờ là đúng.
 */
export function vietnamDayRange(from?: string, to?: string): { gte?: Date; lt?: Date } {
  const start = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - VIETNAM_OFFSET_MS)
  return {
    ...(from !== undefined && { gte: start(from) }),
    ...(to !== undefined && { lt: new Date(start(to).getTime() + DAY_MS) }),
  }
}

/** Ngày lịch (YYYY-MM-DD) theo giờ Việt Nam của một thời điểm. */
export function vietnamDay(at: Date): string {
  return new Date(at.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 10)
}

/** Ngày lịch cách `day` đúng `days` ngày; số âm là lùi lại. */
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10)
}

/** "YYYY-MM-DD HH:mm" theo giờ Việt Nam, cho file xuất ra. */
export function vietnamTime(at: Date): string {
  return new Date(at.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 16).replace('T', ' ')
}
