import { describe, expect, it } from 'vitest'
import { InvalidMoneyError, toMoney } from '../../../src/shared/models/money.ts'
import { discountPercent, effectivePrice, priceError } from '../../../src/shared/models/pricing.ts'

describe('toMoney', () => {
  it('BR-01: accepts a whole number of VND', () => {
    expect(toMoney(3_290_000)).toBe(3_290_000)
    expect(toMoney(0)).toBe(0)
  })

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])(
    'BR-01: rejects %s',
    (value) => {
      expect(() => toMoney(value)).toThrow(InvalidMoneyError)
    },
  )
})

describe('effectivePrice', () => {
  it('BR-02: is the sale price when there is one', () => {
    expect(effectivePrice({ price: 3_290_000, salePrice: 2_632_000 })).toBe(2_632_000)
  })

  it('BR-02: is the price when there is no sale', () => {
    expect(effectivePrice({ price: 3_290_000, salePrice: null })).toBe(3_290_000)
  })

  it.each([
    { price: 1_000, salePrice: 1_000 },
    { price: 1_000, salePrice: 1_500 },
    { price: 1_000, salePrice: 0 },
    { price: 0, salePrice: null },
    { price: -5, salePrice: null },
    { price: 1_000.5, salePrice: null },
  ])('BR-02: rejects price $price with sale $salePrice', (input) => {
    expect(() => effectivePrice(input)).toThrow(InvalidMoneyError)
  })
})

describe('discountPercent', () => {
  it('FR-CAT-09: rounds the discount down', () => {
    expect(discountPercent({ price: 3_290_000, salePrice: 2_632_000 })).toBe(20)
    // 33,33…% → 33
    expect(discountPercent({ price: 300_000, salePrice: 200_000 })).toBe(33)
    // 0,1% → 0, không làm tròn lên 1
    expect(discountPercent({ price: 1_000_000, salePrice: 999_000 })).toBe(0)
  })

  it('FR-CAT-09: avoids floating point error', () => {
    // (100 − 71) / 100 · 100 = 28,999… nếu tính bằng số thực
    expect(discountPercent({ price: 100, salePrice: 71 })).toBe(29)
  })

  it('FR-CAT-09: is null without a sale price', () => {
    expect(discountPercent({ price: 3_290_000, salePrice: null })).toBeNull()
  })

  it('BR-02: rejects an invalid sale price', () => {
    expect(() => discountPercent({ price: 1_000, salePrice: 2_000 })).toThrow(InvalidMoneyError)
  })
})

describe('priceError', () => {
  it('BR-02: accepts a price with or without a lower sale price', () => {
    expect(priceError({ price: 3_290_000, salePrice: null })).toBeNull()
    expect(priceError({ price: 3_290_000, salePrice: 2_632_000 })).toBeNull()
  })

  it.each([
    [{ price: 0, salePrice: null }, 'price'],
    [{ price: 1.5, salePrice: null }, 'price'],
    [{ price: 3_290_000, salePrice: 3_290_000 }, 'salePrice'],
    [{ price: 3_290_000, salePrice: 4_000_000 }, 'salePrice'],
    [{ price: 3_290_000, salePrice: 0 }, 'salePrice'],
  ])('BR-02: points at the wrong field for %o', (input, path) => {
    expect(priceError(input)?.path).toBe(path)
  })
})
