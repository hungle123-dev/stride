import { toMoney, type Money } from './money.ts'

export const SHIPPING_METHODS = ['STANDARD', 'EXPRESS'] as const
export type ShippingMethod = (typeof SHIPPING_METHODS)[number]

export type ShippingFees = Record<ShippingMethod, Money>

/** BR-23: thời gian giao dự kiến của từng cách, tính theo ngày. */
export const DELIVERY_DAYS: Record<ShippingMethod, { minDays: number; maxDays: number }> = {
  STANDARD: { minDays: 2, maxDays: 4 },
  EXPRESS: { minDays: 1, maxDays: 2 },
}

/** BR-07: phí của từng cách giao là cấu hình, service đọc rồi truyền vào. */
export function shippingFees(standard: number, express: number): ShippingFees {
  return { STANDARD: toMoney(standard), EXPRESS: toMoney(express) }
}

/** BR-07: giỏ rỗng thì không có phí. */
export function shippingFee(subtotal: Money, method: ShippingMethod, fees: ShippingFees): Money {
  return subtotal === 0 ? toMoney(0) : fees[method]
}

export interface ShippingOption {
  method: ShippingMethod
  fee: Money
  minDays: number
  maxDays: number
}

/** Các cách giao để khách chọn, theo thứ tự hiển thị. */
export function shippingOptions(fees: ShippingFees): ShippingOption[] {
  return SHIPPING_METHODS.map((method) => ({ method, fee: fees[method], ...DELIVERY_DAYS[method] }))
}
