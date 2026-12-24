// Phần thuần của `pnpm size`: tìm file JS tải ngay khi mở trang và so với ngân sách.

/**
 * Ngân sách gzip cho JS tải ngay. Đầu là 131 kB (backlog M4.5); nâng lên 140 kB ngày 2026-12-24
 * khi làm bộ component Studio (ADR-0017): chậm thêm cỡ 0,05 s trên 4G, LCP vẫn do `pnpm perf` canh.
 * Tăng nữa thì ghi lý do trong PR.
 */
export const ENTRY_BUDGET_BYTES = 140_000

// Script module và modulepreload trong index.html: mọi thứ trình duyệt tải trước khi vẽ trang.
// Chunk tải lười (route `lazy`) không nằm ở đây nên không tính.
const ENTRY_TAG =
  /<(?:script[^>]*\stype="module"[^>]*\ssrc|link[^>]*\srel="modulepreload"[^>]*\shref)="([^"]+)"/g

export function entryScripts(html: string): string[] {
  return [...html.matchAll(ENTRY_TAG)].map((match) => match[1] ?? '').filter(Boolean)
}

export interface SizeVerdict {
  ok: boolean
  line: string
}

/** 1 kB = 1.000 byte, cùng đơn vị với output của `vite build`. */
export function formatKb(bytes: number): string {
  return `${(bytes / 1000).toFixed(1)} kB`
}

export function judge(gzipBytes: number, budget: number = ENTRY_BUDGET_BYTES): SizeVerdict {
  const ok = gzipBytes <= budget
  const line = `JS tải ngay: ${formatKb(gzipBytes)} gzip / ngân sách ${formatKb(budget)}`
  return { ok, line: `${ok ? '✅' : '❌'} ${line}` }
}
