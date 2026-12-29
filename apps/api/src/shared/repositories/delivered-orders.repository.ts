import { Prisma } from '../../generated/prisma/client.ts'

/**
 * BR-25, BR-26: chỉ đơn đã giao, tính theo lúc giao, không theo lúc đặt. `delivered_at` do trigger
 * ghi khi đơn thành `DELIVERED`. Dùng sau `SELECT`; bảng đơn là `o`.
 */
export const deliveredBetween = (since: Date, until?: Date) => Prisma.sql`
  FROM orders o
  WHERE o.delivered_at >= ${since}
    ${until === undefined ? Prisma.empty : Prisma.sql`AND o.delivered_at < ${until}`}`
