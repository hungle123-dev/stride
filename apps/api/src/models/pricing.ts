import { InvalidMoneyError, toMoney, type Money } from './money.ts'

export interface PriceInput {
  price: number
  salePrice: number | null
}

/** Kiểm tra BR-02: giá gốc > 0; nếu có giá sale thì 0 < giá sale < giá gốc. */
function assertValidPrices({ price, salePrice }: PriceInput): void {
  toMoney(price)
  if (price === 0) throw new InvalidMoneyError('Giá gốc phải lớn hơn 0')
  if (salePrice === null) return
  toMoney(salePrice)
  if (salePrice === 0 || salePrice >= price) {
    throw new InvalidMoneyError(`Giá sale ${salePrice} phải nằm trong (0, ${price})`)
  }
}

/** Giá bán: giá sale nếu có, ngược lại là giá gốc (BR-02). Dùng để lọc, sắp xếp, tính tiền. */
export function effectivePrice(input: PriceInput): Money {
  assertValidPrices(input)
  return toMoney(input.salePrice ?? input.price)
}

/** % giảm, làm tròn xuống (FR-CAT-09): 3.290.000 → 2.632.000 là 20%. null nếu không sale. */
export function discountPercent(input: PriceInput): number | null {
  assertValidPrices(input)
  if (input.salePrice === null) return null
  // Tính bằng số nguyên để tránh sai số dấu phẩy động (ví dụ 0.29 * 100 = 28.999…)
  return Math.floor(((input.price - input.salePrice) * 100) / input.price)
}
