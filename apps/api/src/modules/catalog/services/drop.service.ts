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

/** FR-DROP-04: `now` là giờ server để web đếm ngược, không tin giờ máy khách. */
export async function listUpcomingDrops(now: Date): Promise<{ now: Date; data: PublicDrop[] }> {
  const drops = await findUpcomingDrops(now)
  return { now, data: drops.map(toPublicDrop) }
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
