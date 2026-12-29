import { config, SHIPPING_FEES } from '../../../config.ts'
import { shareFor } from '../../../shared/models/share-for.ts'
import { shippingOptions, type ShippingOption } from '../../../shared/models/shipping.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { findDropForPurchaseById, findUpcomingDrops } from '../repositories/drop.repository.ts'

export interface DropForPurchase {
  opensAt: Date
  endsAt: Date
  /** Các size đang bán của phối màu */
  skuIds: string[]
}

export async function findDropForPurchase(id: string, db: Db): Promise<DropForPurchase | null> {
  const drop = await findDropForPurchaseById(id, db)
  if (drop === null) return null
  const { opensAt, endsAt, colorway } = drop
  return { opensAt, endsAt, skuIds: colorway.skus.map((sku) => sku.id) }
}

export interface PublicDrop {
  id: string
  opensAt: Date
  endsAt: Date
  product: { name: string; slug: string }
  colorway: {
    name: string
    styleCode: string
    price: number
    salePrice: number | null
    image: { url: string; alt: string } | null
  }
  /** Chỉ còn hay hết, không lộ số tồn (FR-CAT-08) */
  sizes: { skuId: string; size: string; available: boolean }[]
}

// Giờ mở bán cả đám đông hỏi cùng lúc: một giây một lần đọc, size còn/hết trễ tối đa chừng đó (lúc
// mua vẫn kiểm kho thật). Như cache danh mục, không có `CACHE_URL` thì tắt
const upcomingDrops = shareFor(config.CACHE_URL === undefined ? 0 : 1000, (now) =>
  findUpcomingDrops(now),
)

/** FR-DROP-04: `now` là giờ server để web đếm ngược, không tin giờ máy khách. */
export async function listUpcomingDrops(
  now: Date,
): Promise<{ now: Date; shippingOptions: ShippingOption[]; data: PublicDrop[] }> {
  const drops = await upcomingDrops(now)
  // Mua ngay không qua giỏ nên không có báo giá: phí giao đi cùng danh sách
  return { now, shippingOptions: shippingOptions(SHIPPING_FEES), data: drops.map(toPublicDrop) }
}

function toPublicDrop(row: Awaited<ReturnType<typeof findUpcomingDrops>>[number]): PublicDrop {
  const { colorway, ...drop } = row
  const { product, skus, images, ...rest } = colorway
  return {
    ...drop,
    product,
    colorway: { ...rest, image: images[0] ?? null },
    sizes: skus.map(({ id, size, stock }) => ({ skuId: id, size, available: stock > 0 })),
  }
}
