import { prisma } from '../utils/prisma.ts'
import type { Db } from './transaction.repository.ts'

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
