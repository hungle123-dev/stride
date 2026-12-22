export type Badge = 'NEW' | 'SALE' | 'SOLD_OUT'

/** Hàng phát hành trong số ngày này thì có nhãn "Mới" (FR-CAT-09). */
export const NEW_FOR_DAYS = 30
const DAY_MS = 86_400_000

export interface BadgeInput {
  releasedAt: Date
  salePrice: number | null
  /** true khi mọi SKU của phối màu đã hết hàng. */
  soldOut: boolean
}

/** Nhãn của một thẻ sản phẩm. `now` truyền vào để hàm thuần và test được. */
export function colorwayBadges(input: BadgeInput, now: Date): Badge[] {
  const badges: Badge[] = []
  const age = now.getTime() - input.releasedAt.getTime()
  if (age >= 0 && age <= NEW_FOR_DAYS * DAY_MS) badges.push('NEW')
  if (input.salePrice !== null) badges.push('SALE')
  if (input.soldOut) badges.push('SOLD_OUT')
  return badges
}
