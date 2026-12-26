import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import { escapeLikePattern } from '../../../shared/models/search.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'

export interface SkuStockRow {
  id: string
  size: string
  stock: number
  version: number
}

const STOCK_SELECT = { id: true, size: true, stock: true, version: true } as const

/**
 * Đặt tồn kho nếu `version` vẫn đúng (khoá lạc quan, ADR-0005). Đơn trừ kho cũng tăng `version`,
 * nên nhân viên đang xem số cũ không ghi đè được số vừa bị trừ. Trả đúng dòng vừa ghi (RETURNING,
 * đọc lại bằng câu khác có thể thấy số của người ghi sau); null nếu `version` đã cũ.
 */
export async function setStockIfVersion(
  id: string,
  stock: number,
  version: number,
  db: Db = prisma,
): Promise<SkuStockRow | null> {
  const [row] = await db.sku.updateManyAndReturn({
    where: { id, version },
    data: { stock, version: { increment: 1 } },
    select: STOCK_SELECT,
  })
  return row ?? null
}

/** Tên đọc được của một size cho nhật ký: "STD-001 size 42". */
export async function findSkuLabel(id: string, db: Db = prisma): Promise<string> {
  const { size, colorway } = await db.sku.findUniqueOrThrow({
    where: { id },
    select: { size: true, colorway: { select: { styleCode: true } } },
  })
  return `${colorway.styleCode} size ${size}`
}

/** Khoá dòng SKU tới hết transaction, để số đọc được đúng là số sắp bị ghi đè. */
export async function lockSkuStock(id: string, db: Db): Promise<SkuStockRow | null> {
  const rows = await db.$queryRaw<SkuStockRow[]>`
    SELECT id, size, stock, version FROM skus WHERE id = ${id}::uuid FOR NO KEY UPDATE`
  return rows[0] ?? null
}

// Chỉ hàng đang bán: hàng đã ẩn thì hết cũng không cần nhập thêm
const lowStockWhere = (threshold: number): Prisma.SkuWhereInput => ({
  stock: { lte: threshold },
  colorway: { isActive: true, product: { isActive: true } },
})

const LOW_STOCK_SELECT = {
  ...STOCK_SELECT,
  colorway: {
    select: {
      id: true,
      styleCode: true,
      name: true,
      product: { select: { id: true, name: true } },
    },
  },
} satisfies Prisma.SkuSelect

export type LowStockRow = Prisma.SkuGetPayload<{ select: typeof LOW_STOCK_SELECT }>

export interface SkuFilter {
  q?: string | undefined
  /** Chỉ hàng đang bán có tồn ≤ số này; thiếu thì mọi SKU, kể cả đã ẩn */
  maxStock?: number | undefined
}

// Bỏ dấu như tìm kiếm của khách (FR-CAT-06)
async function skuWhere({ q, maxStock }: SkuFilter, db: Db): Promise<Prisma.SkuWhereInput> {
  const where = maxStock === undefined ? {} : lowStockWhere(maxStock)
  if (q === undefined || q === '') return where
  const pattern = Prisma.sql`'%' || unaccent(lower(${escapeLikePattern(q)})) || '%'`
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT c.id FROM colorways c JOIN products p ON p.id = c.product_id
    WHERE unaccent(lower(p.name)) LIKE ${pattern} OR unaccent(lower(c.name)) LIKE ${pattern}
      OR lower(c.style_code) LIKE ${pattern}`
  return { AND: [where, { colorwayId: { in: rows.map((row) => row.id) } }] }
}

const SKU_LIST_SELECT = {
  ...STOCK_SELECT,
  colorway: {
    select: {
      id: true,
      styleCode: true,
      name: true,
      isActive: true,
      images: { orderBy: { position: 'asc' }, take: 1, select: { url: true, alt: true } },
      product: { select: { id: true, name: true, isActive: true } },
    },
  },
} satisfies Prisma.SkuSelect

export type SkuListRow = Prisma.SkuGetPayload<{ select: typeof SKU_LIST_SELECT }>

export async function countSkus(filter: SkuFilter, db: Db = prisma): Promise<number> {
  return db.sku.count({ where: await skuWhere(filter, db) })
}

export async function findSkus(
  filter: SkuFilter,
  page: PageWindow,
  db: Db = prisma,
): Promise<SkuListRow[]> {
  return db.sku.findMany({
    where: await skuWhere(filter, db),
    select: SKU_LIST_SELECT,
    orderBy: [{ stock: 'asc' }, { id: 'asc' }],
    ...page,
  })
}

export async function countLowStock(threshold: number, db: Db = prisma): Promise<number> {
  return db.sku.count({ where: lowStockWhere(threshold) })
}

export async function findLowStock(
  threshold: number,
  page: PageWindow,
  db: Db = prisma,
): Promise<LowStockRow[]> {
  return db.sku.findMany({
    where: lowStockWhere(threshold),
    select: LOW_STOCK_SELECT,
    // Ít nhất trước; hoà thì theo id để phân trang không lặp hay sót dòng
    orderBy: [{ stock: 'asc' }, { id: 'asc' }],
    ...page,
  })
}

/**
 * Trừ kho nếu còn đủ (04-database mục 5): điều kiện `stock >= qty` nằm trong câu UPDATE nên
 * hai đơn cùng lúc không trừ quá số còn lại. false nếu không đủ.
 */
export async function decrementStock(
  skuId: string,
  quantity: number,
  db: Db = prisma,
): Promise<boolean> {
  const updated = await db.$executeRaw`
    UPDATE skus
    SET stock = stock - ${quantity}, version = version + 1, updated_at = now()
    WHERE id = ${skuId}::uuid AND stock >= ${quantity}
  `
  return updated === 1
}

export async function findStocks(skuIds: string[], db: Db = prisma): Promise<Map<string, number>> {
  const rows = await db.sku.findMany({
    where: { id: { in: skuIds } },
    select: { id: true, stock: true },
  })
  return new Map(rows.map((row) => [row.id, row.stock]))
}

/** Cộng trả kho khi huỷ đơn (BR-09). */
export async function incrementStock(
  skuId: string,
  quantity: number,
  db: Db = prisma,
): Promise<void> {
  await db.$executeRaw`
    UPDATE skus
    SET stock = stock + ${quantity}, version = version + 1, updated_at = now()
    WHERE id = ${skuId}::uuid
  `
}
