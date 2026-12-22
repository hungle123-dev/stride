const DAY_MS = 24 * 60 * 60 * 1000

/**
 * Khoảng thời gian của các ngày lịch `from` → `to` (YYYY-MM-DD) theo giờ Việt Nam, có cả ngày `to`.
 * Việt Nam dùng UTC+7 quanh năm, không có giờ mùa hè, nên cộng cố định 24 giờ là đúng.
 */
export function vietnamDayRange(from?: string, to?: string): { gte?: Date; lt?: Date } {
  const start = (day: string) => new Date(`${day}T00:00:00+07:00`)
  return {
    ...(from !== undefined && { gte: start(from) }),
    ...(to !== undefined && { lt: new Date(start(to).getTime() + DAY_MS) }),
  }
}
