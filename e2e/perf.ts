import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { launch, type LaunchedChrome } from 'chrome-launcher'
import lighthouse from 'lighthouse'
import { API_URL, WEB_URL } from './support/config.ts'
import { startStack } from './support/stack.ts'

// pnpm perf (INF-13, NFR-07; Accessibility của NFR-06 từ INF-14): Lighthouse mobile, 4G giả lập (cấu hình
// mặc định), mỗi trang 3 lần, lấy trung vị vì một lần đo trên máy CI dao động nhiều. Báo cáo HTML ở e2e/perf-report.
const RUNS = 3
const LCP_BUDGET_MS = 2500
const CLS_BUDGET = 0.1
const A11Y_MIN = 0.9
const OUT = join(import.meta.dirname, 'perf-report')

interface Sample {
  lcp: number
  cls: number
  a11y: number
}

interface PageResult {
  name: string
  lcp: number
  cls: number
  a11y: number
  ok: boolean
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)] ?? Number.NaN
}

async function audit(chrome: LaunchedChrome, name: string, url: string, run: number) {
  const result = await lighthouse(url, {
    port: chrome.port,
    output: 'html',
    onlyCategories: ['performance', 'accessibility'],
    logLevel: 'error',
  })
  if (!result) throw new Error(`Lighthouse không trả kết quả cho ${url}`)
  writeFileSync(join(OUT, `${name}-${run}.html`), String(result.report))
  const { audits, categories } = result.lhr
  return {
    a11y: categories['accessibility']?.score ?? Number.NaN,
    lcp: audits['largest-contentful-paint']?.numericValue ?? Number.NaN,
    cls: audits['cumulative-layout-shift']?.numericValue ?? Number.NaN,
  } satisfies Sample
}

async function measure(chrome: LaunchedChrome, name: string, url: string): Promise<PageResult> {
  const samples: Sample[] = []
  for (let run = 1; run <= RUNS; run += 1) samples.push(await audit(chrome, name, url, run))
  const lcp = median(samples.map((s) => s.lcp))
  const cls = median(samples.map((s) => s.cls))
  const a11y = median(samples.map((s) => s.a11y))
  const ok = lcp <= LCP_BUDGET_MS && cls <= CLS_BUDGET && a11y >= A11Y_MIN
  return { name, lcp, cls, a11y, ok }
}

// Trang chi tiết lấy sản phẩm đầu tiên của seed, như khách bấm từ trang danh sách
async function pages(): Promise<[string, string][]> {
  const res = await fetch(`${API_URL}/products?limit=1`)
  const body = (await res.json()) as { data: { productSlug: string; styleCode: string }[] }
  const card = body.data[0]
  if (!card) throw new Error('Seed không có sản phẩm nào')
  return [
    ['home', `${WEB_URL}/`],
    ['list', `${WEB_URL}/san-pham?gender=MEN`],
    ['detail', `${WEB_URL}/san-pham/${card.productSlug}?mau=${card.styleCode}`],
  ]
}

function summary(results: PageResult[]): string {
  const rows = results.map(
    (r) =>
      `| ${r.ok ? '✅' : '❌'} ${r.name} | ${(r.lcp / 1000).toFixed(2)} s | ${r.cls.toFixed(3)} | ${Math.round(r.a11y * 100)} |`,
  )
  return [
    `Trung vị ${RUNS} lần, Lighthouse mobile (4G giả lập). Ngưỡng: LCP ≤ ${LCP_BUDGET_MS / 1000} s, CLS ≤ ${CLS_BUDGET}, Accessibility ≥ ${A11Y_MIN * 100}.`,
    '',
    '| Trang | LCP | CLS | Accessibility |',
    '|---|---|---|---|',
    ...rows,
    '',
  ].join('\n')
}

async function main(): Promise<boolean> {
  mkdirSync(OUT, { recursive: true })
  const stack = await startStack()
  // Ubuntu trên CI chặn sandbox của Chromium với người dùng thường; Playwright cũng tắt sandbox như vậy
  const flags = ['--headless=new', ...(process.platform === 'linux' ? ['--no-sandbox'] : [])]
  const chrome = await launch({ chromePath: chromium.executablePath(), chromeFlags: flags })
  try {
    const results: PageResult[] = []
    for (const [name, url] of await pages()) results.push(await measure(chrome, name, url))
    const text = summary(results)
    writeFileSync(join(OUT, 'summary.md'), text)
    process.stdout.write(text)
    return results.every((r) => r.ok)
  } finally {
    chrome.kill()
    await stack.stop()
  }
}

process.exit((await main()) ? 0 : 1)
