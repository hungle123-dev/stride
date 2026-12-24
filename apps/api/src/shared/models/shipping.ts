import { toMoney, type Money } from './money.ts'

export interface ShippingRule {
  fee: Money
  freeFrom: Money
}

/** BR-07: phí và ngưỡng miễn phí là cấu hình, service đọc rồi truyền vào. */
export function shippingRule(fee: number, freeFrom: number): ShippingRule {
  return { fee: toMoney(fee), freeFrom: toMoney(freeFrom) }
}

/** BR-07: phí cố định, miễn phí từ ngưỡng; giỏ rỗng thì không có phí. */
export function shippingFee(subtotal: Money, rule: ShippingRule): Money {
  if (subtotal === 0 || subtotal >= rule.freeFrom) return toMoney(0)
  return rule.fee
}
