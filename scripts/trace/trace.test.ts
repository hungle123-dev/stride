import { describe, expect, it } from 'vitest'
import {
  buildReport,
  findTestedIds,
  findTestsWithoutId,
  parseCurrentMilestone,
  parseRequirements,
  parseStoryPriorities,
} from './trace.ts'

const PRD = `
| ID | User story | Ưu tiên | Đặc tả |
|---|---|---|---|
| US-01 | Là khách… | P0 | FR-CAT-01, 02 |
| US-12 | Là khách chưa đăng nhập… | P1 | FR-CART-06 |
`

const SRS = `
| ID | Yêu cầu | Story |
|---|---|---|
| FR-CAT-01 | Hệ thống phải trả về cây danh mục. | US-01 |
| FR-CART-06 | *(P1)* Khi khách đăng nhập… | US-12 |
| FR-ADM-07 | Nếu hai nhân viên… | US-01, 10 |

| ID | Yêu cầu | Cách đo | Mốc |
|---|---|---|---|
| NFR-01 | p95 ≤ 300 ms | k6 trên máy dev | M1, M7 |
| NFR-02 | 50 yêu cầu đồng thời | Integration test | M3 |
| NFR-10 | Cấu hình qua env | Review | M0, M5 |

| ID | Luật |
|---|---|
| BR-03 | Tồn kho ≥ 0. |
`

describe('parseRequirements', () => {
  const requirements = parseRequirements(SRS, parseStoryPriorities(PRD))
  const byId = Object.fromEntries(requirements.map((r) => [r.id, r]))

  it('reads FR, NFR and BR rows', () => {
    expect(requirements.map((r) => r.id)).toEqual([
      'FR-CAT-01',
      'FR-CART-06',
      'FR-ADM-07',
      'NFR-01',
      'NFR-02',
      'NFR-10',
      'BR-03',
    ])
  })

  it('gives an FR the milestone of its area and the priority of its stories', () => {
    expect(byId['FR-CAT-01']).toMatchObject({ milestone: 'M1', priority: 'P0' })
    expect(byId['FR-ADM-07']).toMatchObject({ milestone: 'M4', priority: 'P0' })
  })

  it('does not read a roadmap story code as a user story', () => {
    const [row] = parseRequirements(
      '| FR-RET-01 | Khách gửi yêu cầu đổi trả. | ADM-01 |',
      parseStoryPriorities(PRD),
    )

    expect(row).toMatchObject({ milestone: 'M7', priority: 'P1' })
  })

  it('marks an FR as P1 when its only story is P1', () => {
    expect(byId['FR-CART-06']).toMatchObject({ priority: 'P1' })
  })

  it('takes the first milestone of an NFR', () => {
    expect(byId['NFR-01']).toMatchObject({ milestone: 'M1' })
    expect(byId['NFR-10']).toMatchObject({ milestone: 'M0' })
  })

  it('requires a named test only for NFRs measured by a test', () => {
    expect(byId['NFR-02']).toMatchObject({ measuredByTest: true })
    expect(byId['NFR-01']).toMatchObject({ measuredByTest: false })
  })
})

describe('findTestedIds', () => {
  it('finds IDs in it, test, describe and it.each titles', () => {
    const source = `
      describe('FR-CAT-01: categories', () => {})
      it("NFR-10: names the missing variable", () => {})
      test(\`BR-03: rejects stock -1\`, () => {})
      it.each([1, 2])('FR-ORD-02: line %i', () => {})
      it.each(Array.from({ length: 3 }, (_, i) => i + 1))('NFR-02: run %i', async (run) => {})
    `

    expect([...findTestedIds(source)].toSorted()).toEqual([
      'BR-03',
      'FR-CAT-01',
      'FR-ORD-02',
      'NFR-02',
      'NFR-10',
    ])
  })

  it('ignores IDs that only appear in comments or code', () => {
    const source = `
      // FR-CAT-01 sẽ làm sau
      const id = 'NFR-02'
      it('reads config', () => {})
    `

    expect(findTestedIds(source).size).toBe(0)
  })
})

describe('findTestsWithoutId', () => {
  it('lists it and test titles that do not start with an ID', () => {
    const source = `
      describe('GET /api/v1/products', () => {
        it('FR-CAT-01: returns the tree', () => {})
        it('WEB-05: creates the account', () => {})
        it.each([1, 2])('INF-01: run %i', () => {})
        test('reads config', () => {})
        test.describe('on a 360 px screen', () => {})
        test('E2E-1 (FR-ORD-01): buys a shoe', () => {})
        it('mentions FR-CAT-02 too late', () => {})
      })
    `

    expect(findTestsWithoutId(source)).toEqual(['reads config', 'mentions FR-CAT-02 too late'])
  })
})

describe('buildReport', () => {
  const requirements = parseRequirements(SRS, parseStoryPriorities(PRD))

  it('blocks only on untested P0 requirements due by the current milestone', () => {
    const report = buildReport(requirements, new Set(['FR-CAT-01']), 'M3')

    expect(report.covered.map((r) => r.id)).toEqual(['FR-CAT-01'])
    expect(report.blocking.map((r) => r.id)).toEqual(['NFR-02'])
    expect(report.pending.map((r) => r.id)).toEqual(['FR-CART-06', 'FR-ADM-07', 'BR-03'])
    expect(report.measuredElsewhere.map((r) => r.id)).toEqual(['NFR-01', 'NFR-10'])
  })

  it('past-only mode lists the current milestone instead of blocking on it', () => {
    const report = buildReport(requirements, new Set(), 'M1', { includeCurrent: false })

    expect(report.blocking).toEqual([])
    expect(report.pending.map((r) => r.id)).toContain('FR-CAT-01')
  })

  it('past-only mode still blocks on a milestone already passed', () => {
    const report = buildReport(requirements, new Set(), 'M2', { includeCurrent: false })

    expect(report.blocking.map((r) => r.id)).toEqual(['FR-CAT-01'])
  })

  it('blocks a P0 FR of the current milestone that has no test', () => {
    expect(buildReport(requirements, new Set(), 'M1').blocking.map((r) => r.id)).toEqual([
      'FR-CAT-01',
    ])
  })
})

describe('parseCurrentMilestone', () => {
  it('reads the milestone line of the roadmap', () => {
    expect(parseCurrentMilestone('x\n**Mốc hiện tại:** M4.5\n')).toBe('M4.5')
  })

  it('fails loudly when the line is missing', () => {
    expect(() => parseCurrentMilestone('no line')).toThrow(/Mốc hiện tại/)
  })
})
