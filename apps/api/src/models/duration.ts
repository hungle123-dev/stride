const UNIT_MS = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 } as const

/** "15m" → 900000. Định dạng đã được config.ts kiểm tra (`^\d+[smhd]$`). */
export function durationToMs(duration: string): number {
  const match = /^(\d+)([smhd])$/.exec(duration)
  if (match === null) throw new RangeError(`Thời lượng không hợp lệ: ${duration}`)
  return Number(match[1]) * UNIT_MS[match[2] as keyof typeof UNIT_MS]
}
