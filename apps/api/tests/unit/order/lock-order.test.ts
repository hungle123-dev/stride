import { describe, expect, it } from 'vitest'
import { bySkuId } from '../../../src/modules/order/models/lock-order.ts'

describe('bySkuId', () => {
  it('FR-ORD-02: sorts lines by SKU id ascending so locks are always taken in one order', () => {
    const lines = [{ skuId: 'c' }, { skuId: 'a' }, { skuId: 'b' }, { skuId: 'a' }]

    expect(lines.toSorted(bySkuId).map((line) => line.skuId)).toEqual(['a', 'a', 'b', 'c'])
  })
})
