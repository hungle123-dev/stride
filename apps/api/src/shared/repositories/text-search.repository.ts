import { Prisma } from '../../generated/prisma/client.ts'
import { prisma } from '../infra/prisma.ts'
import { escapeLikePattern } from '../models/search.ts'
import type { Db } from './transaction.repository.ts'

/**
 * Một trong các cột chứa `q`, không phân biệt hoa thường và dấu (FR-CAT-06), `%` và `_` là chữ
 * thường. `unaccent` không IMMUTABLE nên chưa đánh index được; quét tuần tự đạt NFR-01 với 2.000
 * phối màu (PRD Q4).
 */
export function matchesText(q: string, ...columns: Prisma.Sql[]): Prisma.Sql {
  const pattern = Prisma.sql`'%' || unaccent(lower(${escapeLikePattern(q)})) || '%'`
  const matches = columns.map((column) => Prisma.sql`unaccent(lower(${column})) LIKE ${pattern}`)
  return Prisma.sql`(${Prisma.join(matches, ' OR ')})`
}

/**
 * Người có tên hay email chứa `q`: trang đơn hàng, khách hàng và nhật ký cùng tìm một kiểu. Lọc
 * theo cột `search_text` nên nằm trong cùng câu SQL với danh sách, khớp bao nhiêu người cũng được.
 */
export async function findUserFilter(q: string, db: Db = prisma): Promise<Prisma.UserWhereInput> {
  return { searchText: { contains: await findSearchTerm(q, db) } }
}

/** `q` viết theo đúng cách các cột `search_text` lưu: bỏ dấu, chữ thường, `%` `_` là chữ thường. */
export async function findSearchTerm(q: string, db: Db = prisma): Promise<string> {
  const rows = await db.$queryRaw<{ term: string }[]>`
    SELECT unaccent(lower(${escapeLikePattern(q)})) AS term`
  return rows[0]!.term
}

/**
 * Id những người khớp `q`, tối đa `take`: để bảng khác lọc theo `user_id` bằng index, thay vì
 * phải nối với `users` rồi mới lọc được.
 */
export async function findUserIds(q: string, take: number, db: Db = prisma): Promise<string[]> {
  const where = await findUserFilter(q, db)
  const rows = await db.user.findMany({ where, select: { id: true }, take })
  return rows.map((row) => row.id)
}
