import type { Prisma } from '../generated/prisma/client.ts'
import { prisma } from '../utils/prisma.ts'

export interface SkuStockRow {
  id: string
  size: string
  stock: number
  version: number
}

const STOCK_SELECT = { id: true, size: true, stock: true, version: true } as const

/**
 * Đặt tồn kho nếu `version` vẫn đúng (khoá lạc quan, ADR-0005). Đơn trừ kho cũng tăng `version`,
 * nên nhân viên đang xem số cũ không ghi đè được số vừa bị trừ. Trả false nếu `version` đã cũ.
 */
export async function setStockIfVersion(
  id: string,
  stock: number,
  version: number,
): Promise<boolean> {
  const { count } = await prisma.sku.updateMany({
    where: { id, version },
    data: { stock, version: { increment: 1 } },
  })
  return count === 1
}

export function findSkuStock(id: string): Promise<SkuStockRow | null> {
  return prisma.sku.findUnique({ where: { id }, select: STOCK_SELECT })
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

export function countLowStock(threshold: number): Promise<number> {
  return prisma.sku.count({ where: lowStockWhere(threshold) })
}

export function findLowStock(
  threshold: number,
  page: { skip: number; take: number },
): Promise<LowStockRow[]> {
  return prisma.sku.findMany({
    where: lowStockWhere(threshold),
    select: LOW_STOCK_SELECT,
    // Ít nhất trước; hoà thì theo id để phân trang không lặp hay sót dòng
    orderBy: [{ stock: 'asc' }, { id: 'asc' }],
    ...page,
  })
}
