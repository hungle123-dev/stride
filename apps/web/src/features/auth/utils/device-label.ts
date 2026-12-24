// Thứ tự quan trọng: Edge và Chrome đều tự xưng cả "Chrome" lẫn "Safari", Android xưng cả "Linux"
const BROWSERS = [
  ['Edg', 'Edge'],
  ['Firefox', 'Firefox'],
  ['Chrome', 'Chrome'],
  ['Safari', 'Safari'],
] as const
const SYSTEMS = [
  ['Android', 'Android'],
  ['iPhone', 'iPhone'],
  ['iPad', 'iPad'],
  ['Windows', 'Windows'],
  ['Mac OS', 'macOS'],
  ['Linux', 'Linux'],
] as const

/** Chuỗi User-Agent → "Chrome trên Windows", để khách nhận ra máy của mình. */
export function deviceLabel(userAgent: string | null): string {
  const find = (names: readonly (readonly [string, string])[]) =>
    names.find(([mark]) => userAgent?.includes(mark))?.[1]
  const label = [find(BROWSERS), find(SYSTEMS)].filter(Boolean).join(' trên ')
  return label || 'Thiết bị không rõ'
}
