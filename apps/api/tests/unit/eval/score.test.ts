import { describe, expect, it } from 'vitest'
import { HELD_OUT, TUNING, type Group, type Question } from '../../../eval/questions.ts'
import { ndcg, recall, sellable, summarize } from '../../../eval/score.ts'
import { PRODUCT_LINES } from '../../../prisma/seed/catalog-data.ts'
import { EXTRA_PRODUCT_LINES } from '../../../prisma/seed/extra-product-lines.ts'

const count = (items: readonly Question[], group: Group) =>
  items.filter((question) => question.group === group).length

describe('search questions', () => {
  it('SRCH-02: has 40 questions to tune with and 60 kept aside, with no question in both', () => {
    expect([TUNING.length, HELD_OUT.length]).toEqual([40, 60])
    expect(new Set([...TUNING, ...HELD_OUT].map(({ q }) => q)).size).toBe(100)
    const all = [...TUNING, ...HELD_OUT]
    const groups: Group[] = ['name', 'need', 'typo', 'filter', 'absent']
    expect(groups.map((group) => count(all, group))).toEqual([25, 35, 20, 10, 10])
  })

  it('SRCH-02: grades only products that exist, from 1 to 3', () => {
    const codes = new Set([...PRODUCT_LINES, ...EXTRA_PRODUCT_LINES].map((line) => line.code))
    for (const { q, group, grades } of [...TUNING, ...HELD_OUT]) {
      expect([q, Object.keys(grades).filter((code) => !codes.has(code))]).toEqual([q, []])
      expect([q, Object.values(grades).every((g) => g >= 1 && g <= 3)]).toEqual([q, true])
      expect([q, Object.keys(grades).length === 0]).toEqual([q, group === 'absent'])
    }
  })
})

describe('search scores', () => {
  it('SRCH-02: nDCG is 1 for the best order and drops when a better product comes later', () => {
    const grades = { A: 3, B: 1 }
    expect(ndcg(['A', 'B'], grades)).toBe(1)
    // (1/1 + 7/log2(3)) / (7/1 + 1/log2(3))
    expect(ndcg(['B', 'A'], grades)).toBeCloseTo(0.7098, 4)
    expect(ndcg(['X', 'Y'], grades)).toBe(0)
    expect(ndcg([], grades)).toBe(0)
  })

  it('SRCH-02: nDCG and recall look at the first ten products only', () => {
    const late = [...Array.from({ length: 10 }, (_, i) => `X${i}`), 'A']
    expect(ndcg(late, { A: 3 })).toBe(0)
    expect(recall(late, { A: 3 })).toBe(0)
  })

  it('SRCH-02: recall counts good products, not the "will do" ones', () => {
    expect(recall(['A', 'C'], { A: 3, B: 2, C: 1 })).toBe(0.5)
  })

  it('SRCH-02: the summary averages questions and counts empty answers', () => {
    const answers = [
      { group: 'name' as const, q: 'a', grades: { A: 3 }, found: ['A'] },
      { group: 'need' as const, q: 'b', grades: { B: 3 }, found: [] },
      { group: 'absent' as const, q: 'c', grades: {}, found: [] },
    ]
    expect(summarize(sellable(answers))).toEqual({
      questions: 2,
      ndcg: 0.5,
      recall: 0.5,
      empty: 0.5,
    })
  })
})
