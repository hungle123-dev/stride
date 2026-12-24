// pnpm ui:guard: chặn viết tay giao diện ngoài `apps/web/src/components/` (ADR-0017, docs/10 3.2).
// Chỗ có từ trước nằm trong ui-guard/exceptions.json; danh sách chỉ được ngắn đi.
// --update: thu ngắn danh sách sau khi đã sửa bớt (không bao giờ thêm ngoại lệ).
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { compare, countViolations, type Exceptions } from './ui-guard/guard.ts'

const root = join(import.meta.dirname, '../apps/web/src')
const listPath = join(import.meta.dirname, 'ui-guard/exceptions.json')
const SKIP = /^(?:components|testing)\/|\.test\.tsx?$|color-swatches\.ts$/

const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
  .map((entry) => relative(root, join(entry.parentPath, entry.name)).replaceAll('\\', '/'))
  .filter((path) => !SKIP.test(path))
  .toSorted()

const current: Exceptions = Object.fromEntries(
  files
    .map((path) => [path, countViolations(readFileSync(join(root, path), 'utf8'))] as const)
    .filter(([, counts]) => Object.keys(counts).length > 0),
)

const save = (list: Exceptions) => writeFileSync(listPath, `${JSON.stringify(list, null, 2)}\n`)

// Chưa có danh sách: ghi hiện trạng làm mốc
if (!existsSync(listPath)) save(current)
const { added, stale } = compare(JSON.parse(readFileSync(listPath, 'utf8')) as Exceptions, current)

if (added.length > 0) {
  process.stderr.write(
    `❌ Viết tay ngoài components/ (dùng component dùng chung):\n  ${added.join('\n  ')}\n`,
  )
  process.exit(1)
}
if (stale.length > 0 && !process.argv.includes('--update')) {
  process.stderr.write(
    `❌ Danh sách ngoại lệ còn dài hơn thực tế, chạy pnpm ui:guard --update:\n  ${stale.join('\n  ')}\n`,
  )
  process.exit(1)
}
if (stale.length > 0) save(current)
process.stdout.write(`✅ Giao diện viết tay: còn ${Object.keys(current).length} file ngoại lệ\n`)
