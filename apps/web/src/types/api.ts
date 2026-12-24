// Kiểu dữ liệu API mà nhiều tính năng cùng dùng (ADR-0016); định dạng ở docs/05-api.md mục 4.2.
// Thẻ sản phẩm nằm ở đây vì catalog/ (lưới, băng chuyền) và favorites/ (trang "Yêu thích") cùng trả
// về nó, mà catalog/ lại dùng nút tim của favorites/: để ở một trong hai sẽ thành vòng lặp.

export type Badge = 'NEW' | 'SALE' | 'SOLD_OUT'

export interface CardColorway {
  styleCode: string
  colorwayName: string
  image: { url: string; alt: string } | null
  price: number
  salePrice: number | null
  discountPercent: number | null
  badges: Badge[]
  isSoldOut: boolean
}

export interface ProductCardData extends CardColorway {
  name: string
  productSlug: string
  subtitle: string
  colorwayCount: number
  /** Mọi phối màu đang bán, để hiện ảnh nhỏ dưới thẻ. */
  colorways: CardColorway[]
  /** Chưa có đánh giá → null (FR-REV-03) */
  rating: { average: number; count: number } | null
}
