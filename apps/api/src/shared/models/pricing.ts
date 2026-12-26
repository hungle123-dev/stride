import { InvalidMoneyError, toMoney, type Money } from './money.ts'

export interface PriceInput {
  price: number
  salePrice: number | null
}

/** BR-02: giá gốc > 0, giá sale nếu có thì 0 < sale < gốc. Lỗi gắn với ô nào, hoặc null. */
export function priceError(
  input: PriceInput,
): { path: 'price' | 'salePrice'; message: string } | null {
  if (!Number.isSafeInteger(input.price) || input.price <= 0) {
    return { path: 'price', message: 'Giá gốc phải là số nguyên VND lớn hơn 0' }
  }
  const { salePrice } = input
  if (
    salePrice !== null &&
    (!Number.isSafeInteger(salePrice) || salePrice <= 0 || salePrice >= input.price)
  ) {
    return { path: 'salePrice', message: 'Giá sale phải lớn hơn 0 và nhỏ hơn giá gốc' }
  }
  return null
}

function assertValidPrices(input: PriceInput): void {
  const error = priceError(input)
  if (error !== null) throw new InvalidMoneyError(error.message)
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
