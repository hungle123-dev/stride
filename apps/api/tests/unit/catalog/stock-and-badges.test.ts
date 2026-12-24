import { describe, expect, it } from 'vitest'
import { colorwayBadges } from '../../../src/modules/catalog/models/badges.ts'
import { stockStatus } from '../../../src/modules/catalog/models/stock-status.ts'

describe('stockStatus', () => {
  it.each([
    [0, 'OUT_OF_STOCK'],
    [-1, 'OUT_OF_STOCK'],
    [1, 'LOW_STOCK'],
    [3, 'LOW_STOCK'],
    [4, 'IN_STOCK'],
  ] as const)('FR-CAT-07: stock %i → %s', (stock, status) => {
    expect(stockStatus(stock)).toBe(status)
  })
})

describe('colorwayBadges', () => {
  const now = new Date('2026-12-22T12:00:00.000Z')
  const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000)

  it('FR-CAT-09: NEW when released within 30 days', () => {
    expect(
      colorwayBadges({ releasedAt: daysAgo(30), salePrice: null, soldOut: false }, now),
    ).toEqual(['NEW'])
    expect(
      colorwayBadges({ releasedAt: daysAgo(31), salePrice: null, soldOut: false }, now),
    ).toEqual([])
  })

  it('FR-CAT-09: not NEW before the release date', () => {
    expect(
      colorwayBadges({ releasedAt: daysAgo(-1), salePrice: null, soldOut: false }, now),
    ).toEqual([])
  })

  it('FR-CAT-09: SALE and SOLD_OUT', () => {
    expect(colorwayBadges({ releasedAt: daysAgo(90), salePrice: 1, soldOut: true }, now)).toEqual([
      'SALE',
      'SOLD_OUT',
    ])
  })
})
