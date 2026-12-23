import { Prisma } from '../generated/prisma/client.ts'
import type { PageWindow } from '../models/page.ts'
import type { ProductCardRow } from '../models/product-card.ts'
import { prisma } from '../utils/prisma.ts'
import { CARD_COLUMNS, FIRST_IMAGE } from './product.repository.ts'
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

/**
 * Phối màu đại diện của sản phẩm `p` trên thẻ: phối màu đang bán đầu tiên theo thứ tự của trang
 * chi tiết. Sản phẩm không còn phối màu đang bán thì không có dòng nào, nên cũng không hiện
 * (BR-13); dòng yêu thích vẫn nằm trong bảng và hiện lại khi bán tiếp (BR-22).
 */
const FIRST_COLORWAY = Prisma.sql`JOIN LATERAL (
  SELECT * FROM colorways c1
  WHERE c1.product_id = p.id AND c1.is_active
  ORDER BY c1.position, c1.style_code LIMIT 1
) c ON true`

/** Số sản phẩm yêu thích khách đang thấy được, cho `meta.total` của danh sách. */
export async function countVisibleFavorites(userId: string, db: Db = prisma): Promise<number> {
  const rows = await db.$queryRaw<{ total: number }[]>`
    SELECT count(*)::int AS total
    FROM favorites f
    JOIN products p ON p.id = f.product_id
    ${FIRST_COLORWAY}
    WHERE f.user_id = ${userId}::uuid AND p.is_active`
  return rows[0]?.total ?? 0
}

/** Một trang thẻ sản phẩm yêu thích, mới thêm trước (FR-FAV-02). */
export async function findFavoriteCards(
  userId: string,
  { skip, take }: PageWindow,
  db: Db = prisma,
): Promise<ProductCardRow[]> {
  return db.$queryRaw<ProductCardRow[]>`
    SELECT ${CARD_COLUMNS}
    FROM favorites f
    JOIN products p ON p.id = f.product_id
    ${FIRST_COLORWAY}
    JOIN categories cat ON cat.id = p.category_id
    ${FIRST_IMAGE}
    WHERE f.user_id = ${userId}::uuid AND p.is_active
    ORDER BY f.created_at DESC, f.product_id
    LIMIT ${take} OFFSET ${skip}`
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
