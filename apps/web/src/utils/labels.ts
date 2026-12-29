// Giá trị enum của API và nhãn tiếng Việt của chúng (docs/05-api.md).
export const GENDERS = ['MEN', 'WOMEN', 'KIDS', 'UNISEX'] as const
export type Gender = (typeof GENDERS)[number]

export const GENDER_LABELS: Record<string, string> = {
  MEN: 'Nam',
  WOMEN: 'Nữ',
  KIDS: 'Trẻ em',
  UNISEX: 'Unisex',
}

export const COLOR_LABELS: Record<string, string> = {
  BLACK: 'Đen',
  WHITE: 'Trắng',
  GREY: 'Xám',
  RED: 'Đỏ',
  BLUE: 'Xanh dương',
  GREEN: 'Xanh lá',
  YELLOW: 'Vàng',
  ORANGE: 'Cam',
  PINK: 'Hồng',
  PURPLE: 'Tím',
  BROWN: 'Nâu',
  MULTI: 'Nhiều màu',
}

export const SORT_OPTIONS = [
  { value: 'featured', label: 'Nổi bật' },
  { value: 'newest', label: 'Mới nhất' },
  { value: 'price_asc', label: 'Giá: thấp đến cao' },
  { value: 'price_desc', label: 'Giá: cao đến thấp' },
] as const

export const BADGE_LABELS: Record<string, string> = {
  NEW: 'Mới',
  SALE: 'Sale',
  SOLD_OUT: 'Hết hàng',
}

export const labelOf = (labels: Record<string, string>, value: string) => labels[value] ?? value

/** SRS mục 3.1. */
export const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã xác nhận',
  SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao',
  CANCELLED: 'Đã huỷ',
}

export const CARRIER_LABELS = {
  GHN: 'Giao Hàng Nhanh',
  GHTK: 'Giao Hàng Tiết Kiệm',
  VIETTEL_POST: 'Viettel Post',
  JT: 'J&T Express',
}
