import { describe, expect, it } from 'vitest'
import { discountedTotals, promoRejection } from '../../../src/modules/order/models/promo-code.ts'
import { toMoney } from '../../../src/shared/models/money.ts'

const NOW = new Date('2026-12-24T00:00:00Z')
const PROMO = {
  maxUses: 3,
  usedCount: 2,
  expiresAt: new Date('2026-12-25T00:00:00Z'),
  isActive: true,
}

describe('promoRejection', () => {
  it('BR-24: accepts a live code with a use left', () => {
    expect(promoRejection(PROMO, NOW)).toBeNull()
  })

  it.each([
    ['NOT_FOUND', null],
    ['NOT_FOUND', { ...PROMO, isActive: false }],
    ['EXPIRED', { ...PROMO, expiresAt: NOW }],
    ['USED_UP', { ...PROMO, usedCount: 3 }],
  ] as const)('BR-24: rejects with %s', (reason, promo) => {
    expect(promoRejection(promo, NOW)).toBe(reason)
  })
})

describe('discountedTotals', () => {
  it('BR-24: rounds the discount down and leaves the shipping fee alone', () => {
    const totals = {
      subtotal: toMoney(999_999),
      shippingFee: toMoney(40_000),
      total: toMoney(1_039_999),
    }

    expect(discountedTotals(totals, 15)).toEqual({
      subtotal: 999_999,
      discount: 149_999,
      shippingFee: 40_000,
      total: 890_000,
    })
  })
})
