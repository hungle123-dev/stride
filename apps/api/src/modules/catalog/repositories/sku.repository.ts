import { Prisma } from '../../../generated/prisma/client.ts'
import { prisma } from '../../../shared/infra/prisma.ts'
import type { PageWindow } from '../../../shared/models/page.ts'
import { matchesText } from '../../../shared/repositories/text-search.repository.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { sizeText } from '../models/size.ts'

export interface SkuStockRow {
  id: string
  size: string
  stock: number
  version: number
  isActive: boolean
}

const STOCK_SELECT = { id: true, size: true, stock: true, version: true, isActive: true } as const

/** Người gọi đã khoá dòng và so `version`. Tăng `version` để ai đang xem số cũ phải tải lại. */
export async function updateStock(
  id: string,
  stock: number,
  db: Db = prisma,
): Promise<SkuStockRow> {
  return db.sku.update({
    where: { id },
    data: { stock, version: { increment: 1 } },
    select: STOCK_SELECT,
  })
}

/** Tên đọc được của một size cho nhật ký: "STD-001 size 42". */
export async function findSkuLabelById(id: string, db: Db = prisma): Promise<string> {
  const { size, colorway } = await db.sku.findUniqueOrThrow({
    where: { id },
    select: { size: true, colorway: { select: { styleCode: true } } },
  })
  return `${colorway.styleCode} ${sizeText(size)}`
}

export async function findProductIdBySkuId(id: string, db: Db = prisma): Promise<string> {
  const { colorway } = await db.sku.findUniqueOrThrow({
    where: { id },
    select: { colorway: { select: { productId: true } } },
  })
  return colorway.productId
}

export async function updateSkuById(
  id: string,
  changes: { isActive: boolean },
  db: Db = prisma,
): Promise<void> {
  await db.sku.update({ where: { id }, data: changes, select: { id: true } })
}

/** Khoá dòng SKU tới hết transaction, để số đọc được đúng là số sắp bị ghi đè. */
export async function lockSkuStockById(id: string, db: Db): Promise<SkuStockRow | null> {
  const rows = await db.$queryRaw<SkuStockRow[]>`
    SELECT id, size, stock, version, is_active AS "isActive" FROM skus WHERE id = ${id}::uuid FOR NO KEY UPDATE`
  return rows[0] ?? null
}

// Chỉ hàng đang bán: hàng đã ẩn thì hết cũng không cần nhập thêm
const lowStockWhere = (threshold: number): Prisma.SkuWhereInput => ({
  stock: { lte: threshold },
  isActive: true,
  colorway: { isActive: true, product: { isActive: true } },
})

export interface SkuFilter {
  q?: string | undefined
  /** Chỉ hàng đang bán có tồn ≤ số này; thiếu thì mọi SKU, kể cả đã ẩn */
  maxStock?: number | undefined
}

// Bỏ dấu như tìm kiếm của khách (FR-CAT-06)
async function skuWhere({ q, maxStock }: SkuFilter, db: Db): Promise<Prisma.SkuWhereInput> {
  const where = maxStock === undefined ? {} : lowStockWhere(maxStock)
  if (q === undefined || q === '') return where
  const matches = matchesText(q, Prisma.sql`p.name`, Prisma.sql`c.name`, Prisma.sql`c.style_code`)
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT c.id FROM colorways c JOIN products p ON p.id = c.product_id
    WHERE ${matches}`
  return { AND: [where, { colorwayId: { in: rows.map((row) => row.id) } }] }
}

const SKU_LIST_SELECT = {
  ...STOCK_SELECT,
  // Đã trừ khỏi số bán được nhưng hàng chưa rời kho
  orderItems: {
    where: { order: { status: { in: ['PENDING', 'CONFIRMED'] } } },
    select: { quantity: true },
  },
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
    SET stock = stock - ${quantity}, reserved = reserved + ${quantity},
      version = version + 1, updated_at = now()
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

/**
 * Thôi giữ: hàng đã rời kho, hoặc đơn huỷ trước khi xuất (BR-31). Không tăng `version` vì số bán
 * được, thứ nhân viên đang sửa, không đổi.
 */
export async function releaseReservedStock(
  skuId: string,
  quantity: number,
  db: Db = prisma,
): Promise<void> {
  await db.$executeRaw`
    UPDATE skus SET reserved = reserved - ${quantity}, updated_at = now()
    WHERE id = ${skuId}::uuid
  `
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

/** Ai, vì đơn nào: trigger ghi vào `stock_movements` (BR-30). */
export interface StockChange {
  reason: 'ORDER_PLACED' | 'ORDER_CANCELLED' | 'RETURN_RECEIVED' | 'STAFF_SET'
  orderId?: string
  actorId?: string
}

/**
 * Gắn nhãn cho mọi lần đổi tồn của transaction này. Trigger chạy lúc commit nên gọi trước hay
 * sau câu trừ kho đều được, miễn trong cùng transaction.
 */
export async function markStockChanges(change: StockChange, db: Db): Promise<void> {
  await db.$executeRaw`SELECT set_config('stride.stock_change', ${JSON.stringify(change)}, true)`
}
