/** Số tiền VND: số nguyên ≥ 0 (BR-01, ADR-0004). Brand để không lẫn với số thường. */
export type Money = number & { readonly __brand: 'Money' }

export class InvalidMoneyError extends Error {
  override name = 'InvalidMoneyError'
}

/** Kiểm tra và đánh dấu một số là Money. Từ chối số âm, số lẻ, NaN, Infinity. */
export function toMoney(value: number): Money {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new InvalidMoneyError(`Số tiền phải là số nguyên VND ≥ 0, nhận ${value}`)
  }
  return value as Money
}

const VND = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
})

/** 3290000 → "3.290.000 ₫", như trên web; dùng cho email. */
export function formatVnd(amount: Money): string {
  return VND.format(amount)
}
