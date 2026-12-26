import { describe, expect, it } from 'vitest'
import { planCartMerge, type MergeSku } from '../../../src/modules/cart/models/cart-merge.ts'

const onSale = (stock: number): MergeSku => ({ stock, isActive: true, dropOnly: false })
const skus = (entries: [string, MergeSku][]) => new Map(entries)

describe('planCartMerge', () => {
  it('FR-CART-06: adds guest lines and sums quantities of the same SKU', () => {
    const plan = planCartMerge(
      [
        { skuId: 'a', quantity: 2 },
        { skuId: 'b', quantity: 1 },
      ],
      new Map([['a', 1]]),
      skus([
        ['a', onSale(10)],
        ['b', onSale(10)],
      ]),
    )

    expect(plan.writes).toEqual([
      { skuId: 'a', quantity: 3 },
      { skuId: 'b', quantity: 1 },
    ])
    expect(plan.adjustments).toEqual([])
  })

  it('FR-CART-06, BR-10: caps a summed line at 5 and says so', () => {
    const plan = planCartMerge(
      [{ skuId: 'a', quantity: 4 }],
      new Map([['a', 3]]),
      skus([['a', onSale(10)]]),
    )

    expect(plan.writes).toEqual([{ skuId: 'a', quantity: 5 }])
    expect(plan.adjustments).toEqual([
      { skuId: 'a', requested: 4, added: 2, reason: 'QUANTITY_LIMIT' },
    ])
  })

  it('FR-CART-06: caps at stock when stock is the tighter limit', () => {
    const plan = planCartMerge([{ skuId: 'a', quantity: 3 }], new Map(), skus([['a', onSale(2)]]))

    expect(plan.writes).toEqual([{ skuId: 'a', quantity: 2 }])
    expect(plan.adjustments).toEqual([
      { skuId: 'a', requested: 3, added: 2, reason: 'INSUFFICIENT_STOCK' },
    ])
  })

  it('FR-CART-06, BR-10: counts its own new lines towards 20, but still tops up existing ones', () => {
    const current = new Map(Array.from({ length: 19 }, (_, i): [string, number] => [`s${i}`, 1]))
    const all = skus([...current.keys(), 'x', 'y'].map((id): [string, MergeSku] => [id, onSale(9)]))

    const plan = planCartMerge(
      [
        { skuId: 'x', quantity: 1 },
        { skuId: 'y', quantity: 1 },
        { skuId: 's3', quantity: 2 },
      ],
      current,
      all,
    )

    expect(plan.writes).toEqual([
      { skuId: 'x', quantity: 1 },
      { skuId: 's3', quantity: 3 },
    ])
    expect(plan.adjustments).toEqual([{ skuId: 'y', requested: 1, added: 0, reason: 'CART_FULL' }])
  })

  it('BR-04: leaves a line that is already above stock as it is', () => {
    const plan = planCartMerge(
      [{ skuId: 'a', quantity: 1 }],
      new Map([['a', 4]]),
      skus([['a', onSale(2)]]),
    )

    expect(plan.writes).toEqual([])
    expect(plan.adjustments).toEqual([
      { skuId: 'a', requested: 1, added: 0, reason: 'INSUFFICIENT_STOCK' },
    ])
  })
})
