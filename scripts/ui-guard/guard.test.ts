import { describe, expect, it } from 'vitest'
import { compare, countViolations } from './guard.ts'

describe('ui guard', () => {
  it('UI-10: counts hand-written controls, but not hidden inputs or comments', () => {
    const source = `
      // <table> nhắc trong chú thích
      /** <dialog> cũng vậy */
      <button onClick={() => open()}>Mở</button>
      <input
        type="hidden"
        name="id"
      />
      <input value={q} onChange={(event) => setQ(event.target.value)} />
      <select></select><Selector /><textarea rows={2} />
    `

    expect(countViolations(source)).toEqual({ button: 1, input: 1, select: 1, textarea: 1 })
  })

  it('UI-10: counts hex colours and imports of class constants', () => {
    const source = `
      import { CARD_CLASS } from '@/components/display/card-class.ts'
      const BADGE = 'bg-[#ff0000] text-[#fff]'
      <a href="#main">Bỏ qua</a>
    `

    expect(countViolations(source)).toEqual({ color: 2, 'class-import': 1 })
  })

  it('UI-10: fails on anything new and on exceptions that are no longer needed', () => {
    const baseline = { 'a.tsx': { button: 2 }, 'gone.tsx': { input: 1 } }
    const current = { 'a.tsx': { button: 1, select: 1 }, 'b.tsx': { table: 1 } }

    expect(compare(baseline, current)).toEqual({
      added: ['a.tsx: select 1 (cho phép 0)', 'b.tsx: table 1 (cho phép 0)'],
      stale: ['a.tsx: button còn 1 (đang ghi 2)', 'gone.tsx: input còn 0 (đang ghi 1)'],
    })
  })
})
