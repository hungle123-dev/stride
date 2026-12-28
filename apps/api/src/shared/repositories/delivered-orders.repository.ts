import { Prisma } from '../../generated/prisma/client.ts'

/**
 * BR-25, BR-26: chỉ đơn đã giao, tính theo lúc giao (lịch sử trạng thái), không theo lúc đặt.
 * Dùng sau `SELECT`; bảng lịch sử là `h`, đơn là `o`.
 */
export const deliveredBetween = (since: Date, until?: Date) => Prisma.sql`
  FROM order_status_history h
  JOIN orders o ON o.id = h.order_id AND o.status = 'DELIVERED'
  WHERE h.to_status = 'DELIVERED' AND h.created_at >= ${since}
    ${until === undefined ? Prisma.empty : Prisma.sql`AND h.created_at < ${until}`}`
