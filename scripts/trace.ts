// pnpm trace: liệt kê yêu cầu trong SRS chưa có test (07-test-plan mục 6).
// Mã thoát 1 nếu có yêu cầu P0 của mốc hiện tại (hoặc mốc trước) chưa có test,
// hoặc có test chưa ghi ID ở đầu tên (10-quy-uoc-code mục 4).
// --past-only (dùng trên CI): chỉ chặn mốc đã qua; mốc đang làm thì chỉ liệt kê. Test thiếu ID luôn chặn.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import {
  buildReport,
  findTestedIds,
  findTestsWithoutId,
  parseCurrentMilestone,
  parseRequirements,
  parseStoryPriorities,
  type Requirement,
} from './trace/trace.ts'

const root = join(import.meta.dirname, '..')
const read = (path: string) => readFileSync(join(root, path), 'utf8')

const TEST_FILE = /\.(?:int\.)?test\.tsx?$|\.spec\.tsx?$/
const SKIP_DIRS = new Set(['node_modules', 'dist', 'coverage', 'generated', '.git'])

function testFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (SKIP_DIRS.has(entry.name)) return []
    const path = join(dir, entry.name)
    if (entry.isDirectory()) return testFiles(path)
    return TEST_FILE.test(entry.name) ? [path] : []
  })
}

const requirements = parseRequirements(
  read('docs/02-srs.md'),
  parseStoryPriorities(read('docs/01-prd.md')),
)
const milestone = parseCurrentMilestone(read('docs/09-roadmap.md'))
// E2E nằm ngoài apps/ nhưng cũng ghi ID yêu cầu trong tên test
const TEST_ROOTS = ['apps', 'e2e']
const files = TEST_ROOTS.flatMap((dir) => testFiles(join(root, dir)))
const sources = new Map(files.map((file) => [file, readFileSync(file, 'utf8')]))
const tested = new Set([...sources.values()].flatMap((source) => [...findTestedIds(source)]))
const withoutId = [...sources].flatMap(([file, source]) =>
  findTestsWithoutId(source).map(
    (title) => `  ${relative(root, file).replaceAll('\\', '/')}: ${title}`,
  ),
)
const pastOnly = process.argv.includes('--past-only')
const report = buildReport(requirements, tested, milestone, { includeCurrent: !pastOnly })
const scope = pastOnly ? `các mốc trước ${milestone}` : milestone

const line = (r: Requirement) => `  ${r.id.padEnd(11)} ${r.priority}  ${r.milestone ?? '—'}`
const out: string[] = [
  `Mốc hiện tại: ${milestone} · ${requirements.length} yêu cầu · ${files.length} file test (${TEST_ROOTS.map((dir) => `${dir}/`).join(', ')})`,
  '',
  `✅ Đã có test (${report.covered.length})`,
  ...report.covered.map(line),
  '',
  `⏳ Chưa có test, chưa tới hạn (${report.pending.length})`,
  ...report.pending.map(line),
  '',
  `📏 Đo ngoài test: k6, Lighthouse, coverage, review (${report.measuredElsewhere.length})`,
  ...report.measuredElsewhere.map(line),
  '',
  report.blocking.length === 0
    ? `✅ Không thiếu yêu cầu P0 nào tới hạn ở ${scope}`
    : `❌ Thiếu test cho yêu cầu P0 tới hạn ở ${scope} (${report.blocking.length})`,
  ...report.blocking.map(line),
  '',
  withoutId.length === 0
    ? '✅ Test nào cũng ghi ID ở đầu tên'
    : `❌ Test chưa ghi ID ở đầu tên (${withoutId.length})`,
  ...withoutId,
]
process.stdout.write(`${out.join('\n')}\n`)
process.exitCode = report.blocking.length > 0 || withoutId.length > 0 ? 1 : 0
