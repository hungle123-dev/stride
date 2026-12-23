import { describe, expect, it } from 'vitest'
import { entryScripts, judge } from './size.ts'

const HTML = `<head>
    <script type="module" crossorigin src="/assets/index-Y1uGpDLf.js"></script>
    <link rel="modulepreload" crossorigin href="/assets/vendor-AbC.js">
    <link rel="stylesheet" crossorigin href="/assets/index-BSNrbs_h.css">
  </head>`

describe('pnpm size', () => {
  it('NFR-07: counts the entry script and modulepreloads, not CSS', () => {
    expect(entryScripts(HTML)).toEqual(['/assets/index-Y1uGpDLf.js', '/assets/vendor-AbC.js'])
  })

  it('NFR-07: fails only when the gzip size is over the budget', () => {
    expect(judge(131_000, 131_000).ok).toBe(true)
    expect(judge(131_001, 131_000)).toEqual({
      ok: false,
      line: '❌ JS tải ngay: 131.0 kB gzip / ngân sách 131.0 kB',
    })
  })
})
