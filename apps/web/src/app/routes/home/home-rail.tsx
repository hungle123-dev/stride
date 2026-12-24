import { productListPath, ProductRail } from '@/features/catalog/index.ts'

// Mỗi băng chuyền 12 sản phẩm: đủ vài lần bấm "xem tiếp", vẫn nhẹ cho trang chủ
const RAIL_LIMIT = 12

const RAILS = {
  new: { id: 'new-title', title: 'Hàng mới về', params: { sort: 'newest' } },
  sale: { id: 'sale-rail-title', title: 'Đang giảm giá', params: { onSale: 'true' } },
} as const

/** Băng chuyền sản phẩm của trang chủ: hàng mới, hàng đang giảm giá. */
export function HomeRail({ kind }: { kind: keyof typeof RAILS }) {
  const { id, title, params } = RAILS[kind]
  const query = new URLSearchParams({ ...params, limit: String(RAIL_LIMIT) }).toString()
  return <ProductRail id={id} title={title} query={query} moreHref={productListPath(params)} />
}
