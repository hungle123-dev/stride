// pnpm size: chặn khi JS tải ngay của web (chunk đầu) vượt ngân sách gzip (backlog M4.5, NFR-07).
// Đọc apps/web/dist, nên phải `pnpm --filter web build` trước.
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { entryScripts, formatKb, judge } from './size/size.ts'

const dist = join(import.meta.dirname, '..', 'apps', 'web', 'dist')
const indexHtml = join(dist, 'index.html')
if (!existsSync(indexHtml)) {
  process.stderr.write('Chưa có apps/web/dist: chạy `pnpm --filter web build` trước.\n')
  process.exit(1)
}

const files = entryScripts(readFileSync(indexHtml, 'utf8'))
const sizes = files.map((file) => ({ file, gzip: gzipSync(readFileSync(join(dist, file))).length }))
const total = sizes.reduce((sum, { gzip }) => sum + gzip, 0)
const verdict = judge(total)
const lines = [...sizes.map(({ file, gzip }) => `  ${file}  ${formatKb(gzip)}`), verdict.line]
process.stdout.write(`${lines.join('\n')}\n`)
process.exit(verdict.ok ? 0 : 1)
