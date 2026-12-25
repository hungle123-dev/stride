/** Ô bắt đầu bằng các ký tự này bị Excel hiểu là công thức (CSV injection). */
const FORMULA_START = /^[=+\-@\t\r]/

function csvCell(value: string | number): string {
  if (typeof value === 'number') return String(value)
  const safe = FORMULA_START.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** Một dòng theo RFC 4180. */
export function csvLine(cells: readonly (string | number)[]): string {
  return `${cells.map(csvCell).join(',')}\r\n`
}

/** Đầu file: Excel cần dấu BOM mới đọc đúng tiếng Việt. */
export const CSV_BOM = '\uFEFF'
