import { describe, expect, it } from 'vitest'
import { cartTotals, priceLine, type CartLineInput } from '../../../src/modules/cart/models/cart.ts'
import { toMoney } from '../../../src/shared/models/money.ts'
import { shippingFee, shippingFees } from '../../../src/shared/models/shipping.ts'

const fees = shippingFees(30_000, 40_000)
const defaultFees = shippingFees(0, 40_000)
const line = (extra: Partial<CartLineInput> = {}): CartLineInput => ({
  quantity: 2,
  stock: 10,
  price: 1_000_000,
  salePrice: null,
  isActive: true,
  dropOnly: false,
  ...extra,
})

describe('priceLine', () => {
  it('FR-CART-04: uses the current selling price, sale first', () => {
    expect(priceLine(line({ salePrice: 800_000 }))).toEqual({
      unitPrice: 800_000,
      lineTotal: 1_600_000,
      issue: null,
      maxQuantity: 5,
    })
  })

  it.each([
    ['UNAVAILABLE', { isActive: false }, 0],
    ['OUT_OF_STOCK', { stock: 0 }, 0],
    ['INSUFFICIENT_STOCK', { stock: 1 }, 1],
  ] as const)('FR-CART-04: flags %s', (issue, extra, maxQuantity) => {
    expect(priceLine(line(extra))).toMatchObject({ issue, maxQuantity })
  })
})

describe('shippingFee', () => {
  it.each([
    [0, 'STANDARD', 0],
    [0, 'EXPRESS', 0],
    [1_000_000, 'STANDARD', 0],
    [1_000_000, 'EXPRESS', 40_000],
    [5_000_000, 'EXPRESS', 40_000],
  ] as const)('BR-07: subtotal %i with %s shipping costs %i', (subtotal, method, fee) => {
    expect(shippingFee(toMoney(subtotal), method, defaultFees)).toBe(fee)
  })
})

describe('cartTotals', () => {
  it('BR-07: adds the standard fee to the subtotal', () => {
    const totals = cartTotals([priceLine(line({ quantity: 1, price: 1_999_999 }))], fees)

    expect(totals).toEqual({
      subtotal: 1_999_999,
      shippingFee: 30_000,
      total: 2_029_999,
      canCheckout: true,
    })
  })

  it('FR-CART-04: leaves unavailable and sold-out lines out of the subtotal and blocks checkout', () => {
    const lines = [
      priceLine(line({ quantity: 1, price: 500_000 })),
      priceLine(line({ isActive: false })),
      priceLine(line({ stock: 0 })),
      priceLine(line({ quantity: 3, stock: 2, price: 100_000 })),
    ]

    expect(cartTotals(lines, fees)).toEqual({
      subtotal: 800_000,
      shippingFee: 30_000,
      total: 830_000,
      canCheckout: false,
    })
  })

  it('FR-CART-04: treats an empty cart as nothing to pay and nothing to check out', () => {
    expect(cartTotals([], fees)).toEqual({
      subtotal: 0,
      shippingFee: 0,
      total: 0,
      canCheckout: false,
    })
  })
})
