import { describe, expect, it } from 'vitest'
import {
  assertOrderAmounts,
  assertSameCart,
  checkoutSnapshot,
} from '../../../src/modules/order/services/checkout-guard.service.ts'

describe('checkout guards', () => {
  const a = { skuId: 'a', quantity: 2, unitPrice: 1200000 }
  const b = { ...a, skuId: 'b' }
  it('FR-ORD-03: accepts reordered lines and legacy clients', () => {
    expect(checkoutSnapshot([a, b])).toEqual(checkoutSnapshot([b, a]))
    expect(() => assertSameCart([a, b], [b, a])).not.toThrow()
    expect(() => assertSameCart(undefined, [a])).not.toThrow()
  })
  it('FR-ORD-03: rejects a replacement SKU or changed quantities even at equal totals', () => {
    for (const line of [b, { ...a, quantity: 1, unitPrice: 2400000 }]) {
      expect(() => assertSameCart([a], [line])).toThrow(
        expect.objectContaining({ code: 'VERSION_CONFLICT', status: 409 }),
      )
    }
  })
  it('FR-ORD-01: checks both pre-discount and final amounts at the database boundary', () => {
    const max = 2_147_483_647
    expect(() => assertOrderAmounts({ subtotal: max, total: max })).not.toThrow()
    for (const amounts of [
      { subtotal: 3_000_000_000, total: 1_500_000_000 },
      { subtotal: max, total: max + 1 },
    ]) {
      expect(() => assertOrderAmounts(amounts)).toThrow(
        expect.objectContaining({ code: 'ORDER_TOTAL_LIMIT', status: 422 }),
      )
    }
  })
})
