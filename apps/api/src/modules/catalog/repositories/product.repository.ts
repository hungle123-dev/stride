import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import { escapeLikePattern } from '../../../shared/models/search.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { ProductFilters, ProductSort } from '../models/catalog.ts'
import type { ProductCardRow } from '../models/product-card.ts'

/** Giá bán của phối màu `c` (BR-02): giá sale nếu có, không thì giá gốc. Dùng chung cho lọc, sắp xếp, khoảng giá. */
const SELLING_PRICE = Prisma.sql`COALESCE(c.sale_price, c.price)`

type Sql = Prisma.Sql

/** Danh mục được chọn và mọi danh mục con cháu của nó (FR-CAT-02). */
function categoryCondition(slugs: string[]): Sql {
  return Prisma.sql`p.category_id IN (
    WITH RECURSIVE tree AS (
      SELECT id FROM categories WHERE slug = ANY(${slugs}::text[])
      UNION
      SELECT child.id FROM categories child JOIN tree ON child.parent_id = tree.id
    )
    SELECT id FROM tree
  )`
}

function sportCondition(slugs: string[]): Sql {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM product_sports ps JOIN sports s ON s.id = ps.sport_id
    WHERE ps.product_id = p.id AND s.slug = ANY(${slugs}::text[])
  )`
}

/** FR-CAT-04: còn hàng đúng size; khớp partial index `skus_size_colorway_id_in_stock_idx`. */
function sizeCondition(sizes: string[]): Sql {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM skus k
    WHERE k.colorway_id = c.id AND k.stock > 0 AND k.size = ANY(${sizes}::text[])
  )`
}

/**
 * FR-CAT-06: chứa từ khoá, không phân biệt hoa thường và dấu. `unaccent` không IMMUTABLE nên
 * chưa đánh index được; quét tuần tự đạt NFR-01 với 2.000 phối màu (PRD Q4).
 */
function searchCondition(q: string): Sql {
  const pattern = Prisma.sql`'%' || unaccent(lower(${escapeLikePattern(q)})) || '%'`
  return Prisma.sql`(unaccent(lower(p.name)) LIKE ${pattern} OR unaccent(lower(c.name)) LIKE ${pattern} OR lower(c.style_code) LIKE ${pattern})`
}

// Hoà thì xếp theo id để thứ tự ổn định: phân trang không lặp hay sót thẻ.
const ORDER_BY: Record<ProductSort, Sql> = {
  featured: Prisma.sql`c.featured_rank ASC NULLS LAST, c.released_at DESC, c.id`,
  newest: Prisma.sql`c.released_at DESC, c.id`,
  price_asc: Prisma.sql`${SELLING_PRICE} ASC, c.id`,
  price_desc: Prisma.sql`${SELLING_PRICE} DESC, c.id`,
  // `sales` chỉ được nối khi sắp theo bán chạy; hoà thì như sắp xếp nổi bật
  bestselling: Prisma.sql`COALESCE(sales.sold, 0) DESC, c.featured_rank ASC NULLS LAST, c.released_at DESC, c.id`,
}

/** BR-26: số món của từng phối màu trong các đơn giao từ `since`. */
function salesJoin(since: Date): Sql {
  return Prisma.sql`LEFT JOIN (
    SELECT k.colorway_id, sum(oi.quantity) AS sold
    FROM order_status_history h
    JOIN orders o ON o.id = h.order_id AND o.status = 'DELIVERED'
    JOIN order_items oi ON oi.order_id = o.id
    JOIN skus k ON k.id = oi.sku_id
    WHERE h.to_status = 'DELIVERED' AND h.created_at >= ${since}
    GROUP BY k.colorway_id
  ) sales ON sales.colorway_id = c.id`
}

/**
 * Điều kiện WHERE trên `colorways c JOIN products p`, dùng chung cho danh sách và facets.
 * Mọi giá trị đi qua tham số của câu lệnh, không nối chuỗi.
 */
function filterSql(filters: ProductFilters): Sql {
  // BR-13: chỉ hàng đang bán
  const conditions: Sql[] = [Prisma.sql`p.is_active AND c.is_active`]
  const { gender, category, sport, color, size, minPrice, maxPrice, onSale, q } = filters
  if (gender?.length) conditions.push(Prisma.sql`p.gender = ANY(${gender}::gender[])`)
  if (category?.length) conditions.push(categoryCondition(category))
  if (sport?.length) conditions.push(sportCondition(sport))
  if (color?.length) conditions.push(Prisma.sql`c.colors && ${color}::color_family[]`)
  if (size?.length) conditions.push(sizeCondition(size))
  // BR-02: lọc theo giá bán, không theo giá gốc
  if (minPrice !== undefined) {
    conditions.push(Prisma.sql`${SELLING_PRICE} >= ${minPrice}`)
  }
  if (maxPrice !== undefined) {
    conditions.push(Prisma.sql`${SELLING_PRICE} <= ${maxPrice}`)
  }
  if (onSale === true) conditions.push(Prisma.sql`c.sale_price IS NOT NULL`)
  if (onSale === false) conditions.push(Prisma.sql`c.sale_price IS NULL`)
  if (q !== undefined) conditions.push(searchCondition(q))
  return Prisma.join(conditions, ' AND ')
}

/** Số Colorway khớp bộ lọc. */
export async function countProducts(filters: ProductFilters, db: Db = prisma): Promise<number> {
  const rows = await db.$queryRaw<{ total: number }[]>`
    SELECT ${filters.group ? Prisma.sql`count(DISTINCT p.id)` : Prisma.sql`count(*)`}::int AS total
    FROM colorways c JOIN products p ON p.id = c.product_id
    WHERE ${filterSql(filters)}`
  return rows[0]?.total ?? 0
}

export type FacetDimension = 'gender' | 'category' | 'sport' | 'size' | 'color'

// Phần SELECT, JOIN và GROUP BY của từng nhóm facet; viết sẵn trong code, không lấy từ client.
const FACET_SQL: Record<FacetDimension, { select: (unit: Sql) => Sql; join: Sql; group: Sql }> = {
  gender: {
    select: (unit) => Prisma.sql`p.gender::text AS key, count(DISTINCT ${unit})::int AS count`,
    join: Prisma.empty,
    group: Prisma.sql`GROUP BY p.gender ORDER BY p.gender`,
  },
  category: {
    select: (unit) => Prisma.sql`p.category_id::text AS key, count(DISTINCT ${unit})::int AS count`,
    join: Prisma.empty,
    group: Prisma.sql`GROUP BY p.category_id ORDER BY p.category_id`,
  },
  sport: {
    select: (unit) => Prisma.sql`s.slug AS key, count(DISTINCT ${unit})::int AS count`,
    join: Prisma.sql`JOIN product_sports ps ON ps.product_id = p.id
      JOIN sports s ON s.id = ps.sport_id`,
    group: Prisma.sql`GROUP BY s.slug ORDER BY min(s.position), s.slug`,
  },
  size: {
    // Chỉ size còn hàng, khớp với ý nghĩa của bộ lọc size (FR-CAT-04)
    select: (unit) => Prisma.sql`k.size AS key, count(DISTINCT ${unit})::int AS count`,
    join: Prisma.sql`JOIN skus k ON k.colorway_id = c.id AND k.stock > 0`,
    group: Prisma.sql`GROUP BY k.size ORDER BY min(k.size_order), k.size`,
  },
  color: {
    select: (unit) => Prisma.sql`color::text AS key, count(DISTINCT ${unit})::int AS count`,
    join: Prisma.sql`CROSS JOIN LATERAL unnest(c.colors) AS color`,
    group: Prisma.sql`GROUP BY color ORDER BY color`,
  },
}

/** Số phối màu khớp bộ lọc, nhóm theo từng giá trị của một chiều. */
export async function countByDimension(
  filters: ProductFilters,
  dimension: FacetDimension,
  db: Db = prisma,
): Promise<{ key: string; count: number }[]> {
  const { select, join, group } = FACET_SQL[dimension]
  return db.$queryRaw`
    SELECT ${select(filters.group ? Prisma.sql`p.id` : Prisma.sql`c.id`)}
    FROM colorways c JOIN products p ON p.id = c.product_id ${join}
    WHERE ${filterSql(filters)}
    ${group}`
}

/** Giá bán thấp nhất và cao nhất trong các phối màu khớp bộ lọc; null nếu không có. */
export async function findPriceRange(
  filters: ProductFilters,
  db: Db = prisma,
): Promise<{ min: number; max: number } | null> {
  const rows = await db.$queryRaw<{ min: number | null; max: number | null }[]>`
    SELECT min(${SELLING_PRICE})::int AS min,
      max(${SELLING_PRICE})::int AS max
    FROM colorways c JOIN products p ON p.id = c.product_id
    WHERE ${filterSql(filters)}`
  const row = rows[0]
  if (row === undefined || row.min === null || row.max === null) return null
  return { min: row.min, max: row.max }
}

/**
 * Cột của một thẻ sản phẩm (`ProductCardRow`) trên phối màu `c`, sản phẩm `p`, danh mục `cat`
 * và ảnh `img` ({@link FIRST_IMAGE}). Danh sách yêu thích dùng chung để thẻ ở hai nơi giống nhau.
 */
export const CARD_COLUMNS = Prisma.sql`
  p.slug AS "productSlug", c.style_code AS "styleCode", p.name,
  c.name AS "colorwayName", cat.name AS "categoryName", p.gender,
  c.price, c.sale_price AS "salePrice", c.released_at AS "releasedAt",
  img.url AS "imageUrl", img.alt AS "imageAlt",
  (SELECT count(*)::int FROM colorways c2
    WHERE c2.product_id = p.id AND c2.is_active) AS "colorwayCount",
  (SELECT json_agg(json_build_object('styleCode', c3.style_code,
      'colorwayName', c3.name, 'price', c3.price, 'salePrice', c3.sale_price,
      'releasedAt', c3.released_at,
      'isSoldOut', NOT EXISTS (SELECT 1 FROM skus k3 WHERE k3.colorway_id = c3.id AND k3.stock > 0),
      'image', (
      SELECT json_build_object('url', i3.url, 'alt', i3.alt) FROM product_images i3
      WHERE i3.colorway_id = c3.id ORDER BY i3.position LIMIT 1
    )) ORDER BY c3.position, c3.style_code)
    FROM colorways c3 WHERE c3.product_id = p.id AND c3.is_active) AS colorways,
  NOT EXISTS (SELECT 1 FROM skus k
    WHERE k.colorway_id = c.id AND k.stock > 0) AS "isSoldOut",
  p.rating_count AS "ratingCount", p.rating_sum AS "ratingSum"`

/** Ảnh đầu tiên của phối màu `c`, tên `img`; phối màu chưa có ảnh thì các cột là NULL. */
export const FIRST_IMAGE = Prisma.sql`LEFT JOIN LATERAL (
  SELECT url, alt FROM product_images i
  WHERE i.colorway_id = c.id ORDER BY i.position LIMIT 1
) img ON true`

export interface CardOrder {
  sort: ProductSort
  /** Mốc đầu của cửa sổ bán chạy (BR-26) */
  soldSince: Date
}

/** Một trang dữ liệu thẻ sản phẩm; ảnh là ảnh đầu tiên của phối màu. */
export async function findProductCards(
  filters: ProductFilters,
  { sort, soldSince }: CardOrder,
  { skip, take }: PageWindow,
  db: Db = prisma,
): Promise<ProductCardRow[]> {
  // Lọc trước khi chọn phối màu đại diện. Thứ tự toàn cục quyết định cả phân trang và màu hiển thị.
  const order = ORDER_BY[sort]
  const sales = sort === 'bestselling' ? salesJoin(soldSince) : Prisma.empty
  const firstOnly = filters.group ? Prisma.sql`WHERE color_rank = 1` : Prisma.empty
  const rank = filters.group
    ? Prisma.sql`, row_number() OVER (PARTITION BY p.id ORDER BY ${order}) AS color_rank`
    : Prisma.empty
  return db.$queryRaw<ProductCardRow[]>`
    WITH ranked AS (
      SELECT c.id, row_number() OVER (ORDER BY ${order}) AS position ${rank}
      FROM colorways c JOIN products p ON p.id = c.product_id
      ${sales}
      WHERE ${filterSql(filters)}
    ), page AS (
      SELECT id, position FROM ranked ${firstOnly}
      ORDER BY position LIMIT ${take} OFFSET ${skip}
    )
    SELECT ${CARD_COLUMNS}
    FROM page JOIN colorways c ON c.id = page.id
    JOIN products p ON p.id = c.product_id
    JOIN categories cat ON cat.id = p.category_id
    ${FIRST_IMAGE}
    ORDER BY page.position`
}
