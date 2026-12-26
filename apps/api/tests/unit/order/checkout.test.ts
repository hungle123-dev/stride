import { describe, expect, it } from 'vitest'
import {
  checkoutSnapshot,
  fitsAmountColumns,
  isSameCart,
} from '../../../src/modules/order/models/checkout.ts'

describe('checkout rules', () => {
  const a = { skuId: 'a', quantity: 2, unitPrice: 1200000 }
  const b = { ...a, skuId: 'b' }
  it('FR-ORD-03: accepts reordered lines and legacy clients', () => {
    expect(checkoutSnapshot([a, b])).toEqual(checkoutSnapshot([b, a]))
    expect(isSameCart([a, b], [b, a])).toBe(true)
    expect(isSameCart(undefined, [a])).toBe(true)
  })
  it('FR-ORD-03: rejects a replacement SKU or changed quantities even at equal totals', () => {
    for (const line of [b, { ...a, quantity: 1, unitPrice: 2400000 }]) {
      expect(isSameCart([a], [line])).toBe(false)
    }
  })
  it('FR-ORD-01: checks both pre-discount and final amounts at the database boundary', () => {
    const max = 2_147_483_647
    expect(fitsAmountColumns({ subtotal: max, total: max })).toBe(true)
    expect(fitsAmountColumns({ subtotal: 3_000_000_000, total: 1_500_000_000 })).toBe(false)
    expect(fitsAmountColumns({ subtotal: max, total: max + 1 })).toBe(false)
  })
})
