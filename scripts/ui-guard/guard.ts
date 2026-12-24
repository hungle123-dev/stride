// Luật của `pnpm ui:guard` (ADR-0017): ngoài `components/` không viết tay điều khiển, mã màu
// hay hằng chuỗi class. Hàm thuần; đọc file ở ../ui-guard.ts.

/** Số vi phạm theo tên luật; theo từng file là `Exceptions`. */
export type Counts = Record<string, number>
export type Exceptions = Record<string, Counts>

const CONTROLS = ['button', 'input', 'select', 'textarea', 'table', 'dialog', 'details']
const HEX_COLOR = /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/gi
const CLASS_IMPORT = /from '[^']*-class(?:\.ts)?'/g
const COMMENTS = /\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm
/** Ô ẩn chỉ mang dữ liệu theo form, không có giao diện để dùng chung. */
const HIDDEN_INPUT = /<input\s[^<]*?type="hidden"[^<]*?\/>/g

export function countViolations(source: string): Counts {
  const code = source.replace(COMMENTS, '').replace(HIDDEN_INPUT, '')
  const found: [string, number][] = CONTROLS.map((tag) => [
    tag,
    code.match(new RegExp(`<${tag}(?=[\\s/>])`, 'g'))?.length ?? 0,
  ])
  found.push(['color', code.match(HEX_COLOR)?.length ?? 0])
  found.push(['class-import', code.match(CLASS_IMPORT)?.length ?? 0])
  return Object.fromEntries(found.filter(([, count]) => count > 0))
}

/** `added`: vượt ngoại lệ, phải sửa code. `stale`: đã sửa bớt, phải thu ngắn danh sách. */
export function compare(baseline: Exceptions, current: Exceptions) {
  const added: string[] = []
  const stale: string[] = []
  const files = [...new Set([...Object.keys(baseline), ...Object.keys(current)])].toSorted()
  for (const file of files) {
    const rules = { ...baseline[file], ...current[file] }
    for (const rule of Object.keys(rules).toSorted()) {
      const allowed = baseline[file]?.[rule] ?? 0
      const count = current[file]?.[rule] ?? 0
      if (count > allowed) added.push(`${file}: ${rule} ${count} (cho phép ${allowed})`)
      if (count < allowed) stale.push(`${file}: ${rule} còn ${count} (đang ghi ${allowed})`)
    }
  }
  return { added, stale }
}
