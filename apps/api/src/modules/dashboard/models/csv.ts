/** Ô bắt đầu bằng các ký tự này bị Excel hiểu là công thức (CSV injection). */
const FORMULA_START = /^[=+\-@\t\r]/
// Excel ở vùng Việt Nam tách cột bằng ";", nên phần sau dấu đó cũng là đầu một ô
const FORMULA_AFTER_SEMICOLON = /(;[\s"]*)(?=[=+\-@])/g

function csvCell(value: string | number): string {
  if (typeof value === 'number') return String(value)
  const start = FORMULA_START.test(value) ? `'${value}` : value
  const safe = start.replace(FORMULA_AFTER_SEMICOLON, "$1'")
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** Một dòng theo RFC 4180. */
export function csvLine(cells: readonly (string | number)[]): string {
  return `${cells.map(csvCell).join(',')}\r\n`
}

/** Đầu file: Excel cần dấu BOM mới đọc đúng tiếng Việt. */
export const CSV_BOM = '\uFEFF'
