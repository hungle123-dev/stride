import { describe, expect, it } from 'vitest'
import { refundAmount, returnableQuantities } from '../../../src/modules/order/models/return.ts'

const order = {
  subtotal: 1_000_000,
  discount: 100_000,
  items: [
    { skuId: 'a', quantity: 3, unitPrice: 300_000 },
    { skuId: 'b', quantity: 1, unitPrice: 100_000 },
  ],
}

describe('returns', () => {
  it('BR-28: takes the share of the discount off the returned items, rounded up', () => {
    const odd = { ...order, discount: 100_001 }

    expect(refundAmount(order, [{ skuId: 'a', quantity: 1 }])).toBe(270_000)
    expect(refundAmount(odd, [{ skuId: 'a', quantity: 1 }])).toBe(269_999)
  })

  it('BR-28: never refunds more than was paid for the goods, one item at a time', () => {
    const odd = { ...order, discount: 100_001 }
    const each = ['a', 'a', 'a', 'b'].map((skuId) => refundAmount(odd, [{ skuId, quantity: 1 }]))

    const total = each.reduce((sum, amount) => sum + amount, 0)

    expect(total).toBeLessThanOrEqual(odd.subtotal - odd.discount)
  })

  it('BR-28: frees the items of a rejected request again', () => {
    const request = { items: [{ skuId: 'a', quantity: 2 }] }

    const left = returnableQuantities(order.items, [
      { ...request, status: 'REJECTED' },
      { ...request, status: 'REQUESTED' },
    ])

    expect(left.get('a')).toBe(1)
  })
})
