import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import { deliveredBetween } from '../../../shared/repositories/delivered-orders.repository.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export interface DailySalesRow {
  date: string
  revenue: number
  orders: number
}

/**
 * BR-25: tiền hàng trừ giảm giá của đơn đã giao, tính vào ngày giao; tiền hoàn do đổi trả trừ vào
 * ngày hoàn, nên số của ngày đã qua không đổi. Không gồm phí giao. Ngày tính theo giờ Việt Nam.
 */
export async function findDailySales(
  since: Date,
  until?: Date,
  db: Db = prisma,
): Promise<DailySalesRow[]> {
  const before = until === undefined ? Prisma.empty : Prisma.sql`AND r.created_at < ${until}`
  return db.$queryRaw<DailySalesRow[]>`
    SELECT to_char(at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS date,
      sum(revenue)::float8 AS revenue, sum(orders)::int AS orders
    FROM (
      SELECT o.delivered_at AS at, o.subtotal - o.discount AS revenue, 1 AS orders
      ${deliveredBetween(since, until)}
      UNION ALL
      SELECT r.created_at, -r.amount, 0 FROM refunds r
      WHERE r.return_id IS NOT NULL AND r.created_at >= ${since} ${before}
    ) AS entries
    GROUP BY 1
    ORDER BY 1`
}

export interface BestSellerRow {
  productId: string
  name: string
  slug: string
  category: string
  image: { url: string; alt: string } | null
  quantity: number
}

export async function findBestSellers(
  since: Date,
  limit: number,
  db: Db = prisma,
): Promise<BestSellerRow[]> {
  return db.$queryRaw<BestSellerRow[]>`
    WITH sold AS (
      SELECT c.product_id, sum(oi.quantity)::int AS quantity
      FROM (SELECT o.id ${deliveredBetween(since)}) d
      JOIN order_items oi ON oi.order_id = d.id
      JOIN skus k ON k.id = oi.sku_id
      JOIN colorways c ON c.id = k.colorway_id
      GROUP BY c.product_id
    )
    SELECT p.id AS "productId", p.name, p.slug, cat.name AS category, sold.quantity,
      (SELECT json_build_object('url', i.url, 'alt', i.alt)
        FROM colorways c JOIN product_images i ON i.colorway_id = c.id
        WHERE c.product_id = p.id
        ORDER BY c.is_active DESC, c.position, i.position LIMIT 1) AS image
    FROM sold
    JOIN products p ON p.id = sold.product_id
    JOIN categories cat ON cat.id = p.category_id
    ORDER BY sold.quantity DESC, p.name, p.id
    LIMIT ${limit}`
}

/** Nhu cầu theo ngày đặt, kể cả đơn bị hủy. Không dùng để tính doanh số. */
export async function findDailyPlacements(since: Date, db: Db = prisma) {
  return db.$queryRaw<{ date: string; placed: number }[]>`
    SELECT to_char(created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS date,
      count(*)::int AS placed
    FROM orders WHERE created_at >= ${since}
    GROUP BY 1`
}
