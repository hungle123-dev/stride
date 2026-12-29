import { describe, expect, it } from 'vitest'
import { discountedTotals, promoRejection } from '../../../src/modules/order/models/promo-code.ts'
import { toMoney } from '../../../src/shared/models/money.ts'

const NOW = new Date('2026-12-24T00:00:00Z')
const AT = { now: NOW, userUses: 0 }
const PROMO = {
  maxUses: 3,
  usedCount: 2,
  perUserLimit: null,
  expiresAt: new Date('2026-12-25T00:00:00Z'),
  isActive: true,
}

describe('promoRejection', () => {
  it('BR-24: accepts a live code with a use left', () => {
    expect(promoRejection(PROMO, AT)).toBeNull()
    expect(promoRejection({ ...PROMO, perUserLimit: 2 }, { now: NOW, userUses: 1 })).toBeNull()
  })

  it.each([
    ['NOT_FOUND', null],
    ['NOT_FOUND', { ...PROMO, isActive: false }],
    ['EXPIRED', { ...PROMO, expiresAt: NOW }],
    ['USED_UP', { ...PROMO, usedCount: 3 }],
  ] as const)('BR-24: rejects with %s', (reason, promo) => {
    expect(promoRejection(promo, AT)).toBe(reason)
  })
})

describe('promoRejection, per customer', () => {
  it('BR-24: rejects with USER_LIMIT once the customer reached it', () => {
    const promo = { ...PROMO, perUserLimit: 2 }
    expect(promoRejection(promo, { now: NOW, userUses: 2 })).toBe('USER_LIMIT')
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
