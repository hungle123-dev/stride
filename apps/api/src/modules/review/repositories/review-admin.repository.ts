import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import { escapeLikePattern } from '../../../shared/models/search.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export interface AdminReviewFilters {
  product?: string | undefined
  status?: 'VISIBLE' | 'HIDDEN' | undefined
  q?: string | undefined
}

const SELECT = {
  id: true,
  rating: true,
  comment: true,
  isHidden: true,
  createdAt: true,
  updatedAt: true,
  product: { select: { slug: true, name: true } },
  // Nhân viên cần biết ai viết để xử lý vi phạm; khách khác không bao giờ thấy email (FR-REV-04)
  user: { select: { fullName: true, email: true } },
} as const

export type AdminReviewRow = Prisma.ReviewGetPayload<{ select: typeof SELECT }>

// Bỏ dấu như tìm kiếm của khách (FR-CAT-06)
async function productIdsNamed(q: string, db: Db): Promise<string[]> {
  const pattern = Prisma.sql`'%' || unaccent(lower(${escapeLikePattern(q)})) || '%'`
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM products WHERE unaccent(lower(name)) LIKE ${pattern}`
  return rows.map((row) => row.id)
}

async function where(
  { product, status, q }: AdminReviewFilters,
  db: Db,
): Promise<Prisma.ReviewWhereInput> {
  return {
    ...(q !== undefined && q !== '' && { productId: { in: await productIdsNamed(q, db) } }),
    ...(product !== undefined && { product: { slug: product } }),
    ...(status !== undefined && { isHidden: status === 'HIDDEN' }),
  }
}

/** Mọi đánh giá, kể cả đang ẩn, mới nhất trước (FR-REV-05). */
export async function findAdminReviews(
  filters: AdminReviewFilters,
  { skip, take }: PageWindow,
  db: Db = prisma,
): Promise<AdminReviewRow[]> {
  return db.review.findMany({
    where: await where(filters, db),
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip,
    take,
    select: SELECT,
  })
}

export async function countAdminReviews(
  filters: AdminReviewFilters,
  db: Db = prisma,
): Promise<number> {
  return db.review.count({ where: await where(filters, db) })
}

/**
 * Khoá đánh giá tới hết transaction, như khi khách sửa hay xoá (review.repository.ts): ẩn đúng
 * lúc khách xoá thì một bên chờ, điểm của sản phẩm không bị trừ hai lần.
 */
export async function lockReviewById(
  id: string,
  db: Db,
): Promise<{ productId: string; rating: number; isHidden: boolean } | null> {
  const rows = await db.$queryRaw<{ productId: string; rating: number; isHidden: boolean }[]>`
    SELECT product_id AS "productId", rating, is_hidden AS "isHidden"
    FROM reviews WHERE id = ${id}::uuid FOR NO KEY UPDATE`
  return rows[0] ?? null
}

export async function setReviewHidden(
  id: string,
  isHidden: boolean,
  db: Db = prisma,
): Promise<AdminReviewRow> {
  return db.review.update({ where: { id }, data: { isHidden }, select: SELECT })
}

export async function countReviewsCreatedSince(since: Date, db: Db = prisma): Promise<number> {
  return db.review.count({ where: { createdAt: { gte: since } } })
}
