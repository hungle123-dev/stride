import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import { deliveredBetween } from '../../../shared/repositories/delivered-orders.repository.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { ProductFilters, ProductSort } from '../models/catalog.ts'
import type { ProductCardRow } from '../models/product-card.ts'
import { parseSearch } from '../models/search-query.ts'
import { nameScore, wordCondition } from './product-search.repository.ts'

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
    WHERE k.colorway_id = c.id AND k.is_active AND k.stock > 0 AND k.size = ANY(${sizes}::text[])
  )`
}

/** BR-02: so theo giá bán, không theo giá gốc. */
function priceConditions(min: number | undefined, max: number | undefined): Sql[] {
  return [
    ...(min !== undefined ? [Prisma.sql`${SELLING_PRICE} >= ${min}`] : []),
    ...(max !== undefined ? [Prisma.sql`${SELLING_PRICE} <= ${max}`] : []),
  ]
}

/** FR-CAT-06: mọi phần của câu khách gõ đều phải khớp; câu chỉ có dấu câu thì không ra gì. */
function searchCondition(q: string): Sql {
  const { words, sizes, categories, genders, price } = parseSearch(q)
  const conditions = [
    ...words.map(wordCondition),
    ...sizes.map((size) => sizeCondition([size])),
    ...categories.map((slug) => categoryCondition([slug])),
    // Khách tìm "áo nữ" mặc được áo unisex; bộ lọc giới tính thì vẫn lọc đúng giá trị (PRD Q6)
    ...(genders.length > 0
      ? [
          Prisma.sql`p.gender = ANY(${[...genders, ...(genders.every((g) => g === 'KIDS') ? [] : ['UNISEX'])]}::gender[])`,
        ]
      : []),
    ...priceConditions(price.min, price.max),
  ]
  return conditions.length === 0 ? Prisma.sql`FALSE` : Prisma.join(conditions, ' AND ')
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

/** FR-CAT-05: đang tìm mà khách không chọn cách sắp: khớp tên, đúng giới tính, rồi mới nổi bật. */
function orderBy(sort: ProductSort, q: string | undefined): Sql {
  if (sort !== 'featured' || q === undefined) return ORDER_BY[sort]
  const { words, genders } = parseSearch(q)
  const rightGender = Prisma.sql`(p.gender = ANY(${genders}::gender[]))`
  return Prisma.sql`${nameScore(words)} DESC, ${rightGender} DESC, ${ORDER_BY.featured}`
}

/** BR-26: số món của từng phối màu trong các đơn giao từ `since`. */
function salesJoin(since: Date): Sql {
  return Prisma.sql`LEFT JOIN (
    SELECT k.colorway_id, sum(oi.quantity) AS sold
    FROM (SELECT o.id ${deliveredBetween(since)}) d
    JOIN order_items oi ON oi.order_id = d.id
    JOIN skus k ON k.id = oi.sku_id
    GROUP BY k.colorway_id
  ) sales ON sales.colorway_id = c.id`
}

/** Mỗi chiều lọc khách chọn được; facets đếm một chiều thì bỏ điều kiện của chính nó. */
const DIMENSIONS = ['gender', 'category', 'sport', 'color', 'size', 'price', 'sale'] as const
type Dimension = (typeof DIMENSIONS)[number]

/** Tên cột "dòng này khớp chiều đó" trong câu đếm facets. */
const MATCHES: Record<Dimension, Sql> = {
  gender: Prisma.sql`ok_gender`,
  category: Prisma.sql`ok_category`,
  sport: Prisma.sql`ok_sport`,
  color: Prisma.sql`ok_color`,
  size: Prisma.sql`ok_size`,
  price: Prisma.sql`ok_price`,
  sale: Prisma.sql`ok_sale`,
}

/** Điều kiện của từng chiều trên `colorways c JOIN products p`; chiều không lọc thì TRUE. */
function dimensionConditions(filters: ProductFilters): Record<Dimension, Sql> {
  const { gender, category, sport, color, size, minPrice, maxPrice, onSale } = filters
  const all = Prisma.sql`TRUE`
  const price = priceConditions(minPrice, maxPrice)
  return {
    gender: gender?.length ? Prisma.sql`p.gender = ANY(${gender}::gender[])` : all,
    category: category?.length ? categoryCondition(category) : all,
    sport: sport?.length ? sportCondition(sport) : all,
    color: color?.length ? Prisma.sql`c.colors && ${color}::color_family[]` : all,
    size: size?.length ? sizeCondition(size) : all,
    price: price.length > 0 ? Prisma.join(price, ' AND ') : all,
    sale:
      onSale === undefined
        ? all
        : onSale
          ? Prisma.sql`c.sale_price IS NOT NULL`
          : Prisma.sql`c.sale_price IS NULL`,
  }
}

/** Điều kiện không thuộc chiều nào: hàng đang bán (BR-13) và từ khoá tìm kiếm. */
function baseCondition({ q }: ProductFilters): Sql {
  const active = Prisma.sql`p.is_active AND c.is_active`
  return q === undefined ? active : Prisma.sql`${active} AND ${searchCondition(q)}`
}

/** Mọi giá trị đi qua tham số của câu lệnh, không nối chuỗi. */
function filterSql(filters: ProductFilters): Sql {
  const conditions = dimensionConditions(filters)
  const chosen = DIMENSIONS.map((dimension) => Prisma.sql`(${conditions[dimension]})`)
  return Prisma.join([baseCondition(filters), ...chosen], ' AND ')
}

/** Số Colorway khớp bộ lọc. */
export async function countProducts(filters: ProductFilters, db: Db = prisma): Promise<number> {
  const rows = await db.$queryRaw<{ total: number }[]>`
    SELECT ${filters.group ? Prisma.sql`count(DISTINCT p.id)` : Prisma.sql`count(*)`}::int AS total
    FROM colorways c JOIN products p ON p.id = c.product_id
    WHERE ${filterSql(filters)}`
  return rows[0]?.total ?? 0
}

type KeyCount = { key: string; count: number }

export interface FacetRow {
  total: number
  onSale: number
  price: { min: number | null; max: number | null }
  gender: KeyCount[]
  category: KeyCount[]
  sport: KeyCount[]
  size: KeyCount[]
  color: KeyCount[]
}

/** Gom các dòng (key, count, sort) thành một mảng JSON theo thứ tự hiển thị. */
const asList = (groups: Sql): Sql => Prisma.sql`(
  SELECT coalesce(json_agg(json_build_object('key', g.key, 'count', g.count)
    ORDER BY g.sort, g.key), '[]')
  FROM (${groups}) g)`

/**
 * Mọi con số của bộ lọc trong một câu: quét phối màu một lần, đánh dấu từng chiều có khớp không,
 * rồi mỗi nhóm đếm những dòng khớp các chiều còn lại.
 */
export async function countFacets(filters: ProductFilters, db: Db = prisma): Promise<FacetRow> {
  const conditions = dimensionConditions(filters)
  const flags = DIMENSIONS.map((d) => Prisma.sql`(${conditions[d]}) AS ${MATCHES[d]}`)
  const except = (skipped?: Dimension): Sql => {
    const others = DIMENSIONS.filter((d) => d !== skipped)
    return Prisma.join(
      others.map((d) => MATCHES[d]),
      ' AND ',
    )
  }
  const unit = filters.group ? Prisma.sql`m.product_id` : Prisma.sql`m.id`
  const count = Prisma.sql`count(DISTINCT ${unit})::int`
  const rows = await db.$queryRaw<FacetRow[]>`
    WITH m AS MATERIALIZED (
      SELECT c.id, p.id AS product_id, p.gender, p.category_id, c.colors,
        ${SELLING_PRICE} AS price, c.sale_price IS NOT NULL AS on_sale, ${Prisma.join(flags)}
      FROM colorways c JOIN products p ON p.id = c.product_id
      WHERE ${baseCondition(filters)}
    )
    SELECT
      (SELECT ${count} FROM m WHERE ${except()}) AS total,
      (SELECT ${count} FROM m WHERE ${except('sale')} AND on_sale) AS "onSale",
      (SELECT json_build_object('min', min(price), 'max', max(price))
        FROM m WHERE ${except('price')}) AS price,
      ${asList(Prisma.sql`SELECT gender::text AS key, ${count} AS count, gender AS sort
        FROM m WHERE ${except('gender')} GROUP BY gender`)} AS gender,
      ${asList(Prisma.sql`SELECT category_id::text AS key, ${count} AS count, category_id AS sort
        FROM m WHERE ${except('category')} GROUP BY category_id`)} AS category,
      ${asList(Prisma.sql`SELECT s.slug AS key, ${count} AS count, min(s.position) AS sort
        FROM m JOIN product_sports ps ON ps.product_id = m.product_id
        JOIN sports s ON s.id = ps.sport_id
        WHERE ${except('sport')} GROUP BY s.slug`)} AS sport,
      ${asList(Prisma.sql`SELECT k.size AS key, ${count} AS count, min(k.size_order) AS sort
        FROM m JOIN skus k ON k.colorway_id = m.id AND k.is_active AND k.stock > 0
        WHERE ${except('size')} GROUP BY k.size`)} AS size,
      ${asList(Prisma.sql`SELECT color::text AS key, ${count} AS count, color AS sort
        FROM m CROSS JOIN LATERAL unnest(m.colors) AS color
        WHERE ${except('color')} GROUP BY color`)} AS color`
  // Câu chỉ toàn truy vấn con nên luôn có đúng một dòng
  return rows[0]!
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
      'isSoldOut', NOT EXISTS (SELECT 1 FROM skus k3 WHERE k3.colorway_id = c3.id AND k3.is_active AND k3.stock > 0),
      'image', (
      SELECT json_build_object('url', i3.url, 'alt', i3.alt) FROM product_images i3
      WHERE i3.colorway_id = c3.id ORDER BY i3.position LIMIT 1
    )) ORDER BY c3.position, c3.style_code)
    FROM colorways c3 WHERE c3.product_id = p.id AND c3.is_active) AS colorways,
  NOT EXISTS (SELECT 1 FROM skus k
    WHERE k.colorway_id = c.id AND k.is_active AND k.stock > 0) AS "isSoldOut",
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
  const order = orderBy(sort, filters.q)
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
