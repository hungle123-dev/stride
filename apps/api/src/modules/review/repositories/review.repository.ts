import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { RatingChange } from '../models/review.ts'

export interface OwnReviewRow {
  id: string
  rating: number
  comment: string | null
  isHidden: boolean
  createdAt: Date
  updatedAt: Date
}

const SELECT = {
  id: true,
  rating: true,
  comment: true,
  isHidden: true,
  createdAt: true,
  updatedAt: true,
} as const

/** BR-19: khách có ít nhất một đơn đã giao chứa một SKU của sản phẩm. */
export async function hasDeliveredPurchase(
  userId: string,
  productId: string,
  db: Db = prisma,
): Promise<boolean> {
  const rows = await db.$queryRaw<{ ok: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM orders o
      JOIN order_items oi ON oi.order_id = o.id
      JOIN skus k ON k.id = oi.sku_id
      JOIN colorways c ON c.id = k.colorway_id
      WHERE o.user_id = ${userId}::uuid AND o.status = 'DELIVERED' AND c.product_id = ${productId}::uuid
    ) AS ok`
  return rows[0]?.ok ?? false
}

/**
 * Đánh giá của khách cho sản phẩm, khoá dòng tới hết transaction: nhân viên ẩn đánh giá cùng lúc
 * thì một bên chờ bên kia, nên điểm của sản phẩm không bị trừ hai lần.
 */
export async function lockOwnReview(
  productId: string,
  userId: string,
  db: Db,
): Promise<OwnReviewRow | null> {
  const rows = await db.$queryRaw<OwnReviewRow[]>`
    SELECT id, rating, comment, is_hidden AS "isHidden", created_at AS "createdAt",
      updated_at AS "updatedAt"
    FROM reviews WHERE product_id = ${productId}::uuid AND user_id = ${userId}::uuid
    FOR NO KEY UPDATE`
  return rows[0] ?? null
}

export async function findOwnReview(
  productId: string,
  userId: string,
  db: Db = prisma,
): Promise<OwnReviewRow | null> {
  return db.review.findUnique({
    where: { productId_userId: { productId, userId } },
    select: SELECT,
  })
}

export async function insertReview(
  data: { productId: string; userId: string; rating: number; comment: string | null },
  db: Db = prisma,
): Promise<OwnReviewRow> {
  return db.review.create({ data, select: SELECT })
}

export async function updateReviewById(
  id: string,
  data: { rating: number; comment: string | null },
  db: Db = prisma,
): Promise<OwnReviewRow> {
  return db.review.update({ where: { id }, data, select: SELECT })
}

export async function deleteReviewById(id: string, db: Db = prisma): Promise<void> {
  await db.review.delete({ where: { id } })
}

/**
 * Cộng thẳng trong câu UPDATE, không đọc rồi ghi: hai khách đánh giá cùng lúc thì PostgreSQL xếp
 * hai câu lần lượt trên dòng sản phẩm, không mất lần cộng nào (FR-REV-03).
 */
export async function adjustProductRating(
  productId: string,
  { count, sum }: RatingChange,
  db: Db = prisma,
): Promise<void> {
  if (count === 0 && sum === 0) return
  await db.$executeRaw`
    UPDATE products SET rating_count = rating_count + ${count}, rating_sum = rating_sum + ${sum}
    WHERE id = ${productId}::uuid`
}

export interface PublicReviewRow {
  id: string
  rating: number
  comment: string | null
  createdAt: Date
  authorName: string
}

/** Một trang đánh giá đang hiện, mới nhất trước (FR-REV-02); khớp partial index của bảng. */
export async function findVisibleReviews(
  productId: string,
  { skip, take }: PageWindow,
  db: Db = prisma,
): Promise<PublicReviewRow[]> {
  return db.$queryRaw<PublicReviewRow[]>`
    SELECT r.id, r.rating, r.comment, r.created_at AS "createdAt", u.full_name AS "authorName"
    FROM reviews r JOIN users u ON u.id = r.user_id
    WHERE r.product_id = ${productId}::uuid AND NOT r.is_hidden
    ORDER BY r.created_at DESC, r.id DESC
    LIMIT ${take} OFFSET ${skip}`
}

/** Số đánh giá đang hiện theo từng mức sao; mức không có đánh giá nào thì không có dòng. */
export async function countVisibleByStars(
  productId: string,
  db: Db = prisma,
): Promise<{ rating: number; count: number }[]> {
  return db.$queryRaw<{ rating: number; count: number }[]>`
    SELECT rating::int AS rating, count(*)::int AS count
    FROM reviews WHERE product_id = ${productId}::uuid AND NOT is_hidden
    GROUP BY rating`
}

/** Điểm giữ sẵn trên sản phẩm (FR-REV-03): tổng đã khớp với các đánh giá đang hiện. */
export async function findProductRating(
  productId: string,
  db: Db = prisma,
): Promise<{ ratingCount: number; ratingSum: number }> {
  return db.product.findUniqueOrThrow({
    where: { id: productId },
    select: { ratingCount: true, ratingSum: true },
  })
}
