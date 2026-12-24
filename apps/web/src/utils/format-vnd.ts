const VND = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
  maximumFractionDigits: 0,
})

/** 3290000 → "3.290.000 ₫". Tiền luôn là số nguyên VND (ADR-0004). */
export function formatVnd(amount: number): string {
  return VND.format(amount)
}
