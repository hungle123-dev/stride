import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

// BR-25, BR-26: chỉ đơn đã giao, tính theo lúc giao (lịch sử trạng thái), không theo lúc đặt
const deliveredBetween = (since: Date, until?: Date) => Prisma.sql`
  FROM order_status_history h
  JOIN orders o ON o.id = h.order_id AND o.status = 'DELIVERED'
  WHERE h.to_status = 'DELIVERED' AND h.created_at >= ${since}
    ${until === undefined ? Prisma.empty : Prisma.sql`AND h.created_at < ${until}`}`

export interface DailySalesRow {
  date: string
  revenue: number
  orders: number
}

// BR-25: tiền đổi trả đã hoàn trừ vào ngày giao của đơn đó
const REFUNDED = Prisma.sql`(SELECT coalesce(sum(r.refund_amount), 0) FROM order_returns r
  WHERE r.order_id = o.id AND r.status = 'REFUNDED')`

/**
 * Doanh thu (tiền hàng trừ giảm giá và tiền đã hoàn do đổi trả, không gồm phí giao) và số đơn
 * mỗi ngày giờ Việt Nam.
 */
export async function findDailySales(
  since: Date,
  until?: Date,
  db: Db = prisma,
): Promise<DailySalesRow[]> {
  return db.$queryRaw<DailySalesRow[]>`
    SELECT to_char(h.created_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD') AS date,
      sum(o.subtotal - o.discount - ${REFUNDED})::float8 AS revenue, count(*)::int AS orders
    ${deliveredBetween(since, until)}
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
