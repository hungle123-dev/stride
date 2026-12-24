import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

/** Mọi dòng yêu thích của khách, kể cả sản phẩm đang ẩn: giới hạn 100 tính trên cả những dòng này (BR-22). */
export async function countFavorites(userId: string, db: Db = prisma): Promise<number> {
  return db.favorite.count({ where: { userId } })
}

export async function hasFavorite(
  userId: string,
  productId: string,
  db: Db = prisma,
): Promise<boolean> {
  const row = await db.favorite.findUnique({
    where: { userId_productId: { userId, productId } },
    select: { productId: true },
  })
  return row !== null
}

/** Đã có thì không đổi gì, kể cả `created_at`: thêm lại không đẩy sản phẩm lên đầu danh sách. */
export async function insertFavorite(
  userId: string,
  productId: string,
  db: Db = prisma,
): Promise<void> {
  await db.favorite.createMany({ data: [{ userId, productId }], skipDuplicates: true })
}

export async function deleteFavoriteBySlug(
  userId: string,
  slug: string,
  db: Db = prisma,
): Promise<void> {
  await db.favorite.deleteMany({ where: { userId, product: { slug } } })
}

/** Slug của mọi sản phẩm yêu thích (tối đa 100), để web đánh dấu nút tim (FR-FAV-03). */
export async function findFavoriteSlugs(userId: string, db: Db = prisma): Promise<string[]> {
  const rows = await db.favorite.findMany({
    where: { userId },
    orderBy: [{ createdAt: 'desc' }, { productId: 'asc' }],
    select: { product: { select: { slug: true } } },
  })
  return rows.map((row) => row.product.slug)
}
