import { prisma } from '../../../shared/infra/prisma.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { ProductCardRow } from '../models/product-card.ts'
import { CARD_COLUMNS, FIRST_IMAGE } from './product.repository.ts'

/**
 * Sản phẩm khác danh mục, cùng ít nhất một môn với các sản phẩm `slugs` và cùng giới tính với một
 * trong số đó (hoặc unisex; toàn unisex thì giới nào cũng được), chung nhiều môn trước rồi mới ra
 * mắt trước. Thẻ là phối màu đang bán còn hàng đầu tiên, nên không gợi ý món đã hết.
 */
export async function findPairingCards(
  slugs: string[],
  limit: number,
  db: Db = prisma,
): Promise<ProductCardRow[]> {
  return db.$queryRaw<ProductCardRow[]>`
    WITH chosen AS (SELECT id, category_id, gender FROM products WHERE slug = ANY(${slugs}::text[])),
    matches AS (
      SELECT ps.product_id, count(DISTINCT ps.sport_id) AS shared
      FROM product_sports ps
      WHERE ps.sport_id IN (
        SELECT sport_id FROM product_sports WHERE product_id IN (SELECT id FROM chosen)
      )
      GROUP BY ps.product_id
    )
    SELECT ${CARD_COLUMNS}
    FROM matches m
    JOIN products p ON p.id = m.product_id
    JOIN LATERAL (
      SELECT * FROM colorways c1
      WHERE c1.product_id = p.id AND c1.is_active
        AND EXISTS (SELECT 1 FROM skus k WHERE k.colorway_id = c1.id AND k.is_active AND k.stock > 0)
      ORDER BY c1.position, c1.style_code LIMIT 1
    ) c ON true
    JOIN categories cat ON cat.id = p.category_id
    ${FIRST_IMAGE}
    WHERE p.is_active AND p.category_id NOT IN (SELECT category_id FROM chosen)
      AND (
        p.gender = 'UNISEX'
        OR p.gender IN (SELECT gender FROM chosen)
        OR NOT EXISTS (SELECT 1 FROM chosen WHERE gender <> 'UNISEX')
      )
    ORDER BY m.shared DESC, c.released_at DESC, p.id
    LIMIT ${limit}`
}
