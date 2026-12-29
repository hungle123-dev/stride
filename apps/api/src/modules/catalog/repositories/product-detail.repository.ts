import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { ProductDetailRow } from '../models/product-detail.ts'

// Truy vấn một sản phẩm theo slug; danh sách, lọc và facets ở product.repository.ts

/** Sản phẩm đang bán theo slug, kèm phối màu đang bán, ảnh và SKU theo thứ tự hiển thị. */
export async function findActiveProductBySlug(
  slug: string,
  now: Date,
  db: Db = prisma,
): Promise<ProductDetailRow | null> {
  const product = await db.product.findFirst({
    where: { slug, isActive: true },
    select: {
      slug: true,
      name: true,
      description: true,
      gender: true,
      attributes: true,
      categoryId: true,
      sports: {
        select: { sport: { select: { name: true, slug: true } } },
        orderBy: { sport: { position: 'asc' } },
      },
      colorways: {
        // BR-13: phối màu đã ẩn không hiện
        where: { isActive: true },
        orderBy: [{ position: 'asc' }, { styleCode: 'asc' }],
        select: {
          styleCode: true,
          name: true,
          colors: true,
          price: true,
          salePrice: true,
          releasedAt: true,
          drops: { where: { endsAt: { gt: now } }, take: 1, select: { id: true } },
          images: { orderBy: { position: 'asc' }, select: { url: true, alt: true } },
          skus: {
            where: { isActive: true },
            orderBy: { sizeOrder: 'asc' },
            select: { id: true, size: true, stock: true },
          },
        },
      },
    },
  })
  if (product === null) return null
  return { ...product, sports: product.sports.map(({ sport }) => sport) }
}

/**
 * Id của sản phẩm khách đang thấy được theo slug: sản phẩm đang bán và còn ít nhất một phối màu
 * đang bán, cùng điều kiện với trang chi tiết (BR-13).
 */
export async function findVisibleProductId(slug: string, db: Db = prisma): Promise<string | null> {
  const product = await db.product.findFirst({
    where: { slug, isActive: true, colorways: { some: { isActive: true } } },
    select: { id: true },
  })
  return product?.id ?? null
}

/** Id của sản phẩm theo slug, kể cả sản phẩm đang ẩn. */
export async function findProductIdBySlug(slug: string, db: Db = prisma): Promise<string | null> {
  const product = await db.product.findUnique({ where: { slug }, select: { id: true } })
  return product?.id ?? null
}
