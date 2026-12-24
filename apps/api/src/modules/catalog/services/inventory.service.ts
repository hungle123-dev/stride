import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import type { LowStockQuery, SetStockInput, SkuListQuery } from '../http/inventory.schema.ts'
import { LOW_STOCK_MAX } from '../models/stock-status.ts'
import {
  countLowStock,
  countSkus,
  findLowStock,
  findSkus,
  findSkuStock,
  setStockIfVersion,
  type LowStockRow,
  type SkuListRow,
  type SkuStockRow,
} from '../repositories/sku.repository.ts'

// Module đơn hàng trừ và trả kho trong transaction của nó
export {
  countLowStock,
  decrementStock,
  findStocks,
  incrementStock,
} from '../repositories/sku.repository.ts'

export type SkuStock = SkuStockRow
export type LowStockSku = LowStockRow

/**
 * FR-ADM-03: đặt tồn kho theo `version` nhân viên đang thấy. `version` đã cũ thì trả 409 kèm
 * số hiện tại, để nhân viên xem lại rồi nhập tiếp, không ghi đè lên một đơn vừa trừ kho.
 */
export async function setStock(skuId: string, input: SetStockInput): Promise<SkuStock> {
  const written = await setStockIfVersion(skuId, input.stock, input.version)
  if (written !== null) return written
  const current = await findSkuStock(skuId)
  if (current === null) throw notFound('SKU')
  throw new AppError('VERSION_CONFLICT', {
    detail: `Tồn kho vừa thay đổi, hiện còn ${current.stock}. Hãy kiểm tra rồi nhập lại.`,
    errors: [{ stock: current.stock, version: current.version }],
  })
}

/** FR-ADM-04: SKU đang bán có tồn ≤ ngưỡng, ít nhất trước. */
export async function listLowStock(query: LowStockQuery): Promise<Page<LowStockSku>> {
  const { threshold, page, limit } = query
  const [total, rows] = await Promise.all([
    countLowStock(threshold),
    findLowStock(threshold, pageWindow({ page, limit })),
  ])
  return toPage(rows, { page, limit }, total)
}

export interface SkuListItem extends SkuStock {
  /** false: phối màu hoặc sản phẩm đang ẩn */
  isActive: boolean
  colorway: {
    id: string
    styleCode: string
    name: string
    image: { url: string; alt: string } | null
    product: { id: string; name: string }
  }
}

function toSkuListItem({ colorway, ...sku }: SkuListRow): SkuListItem {
  const { images, isActive, product, ...rest } = colorway
  return {
    ...sku,
    isActive: isActive && product.isActive,
    colorway: {
      ...rest,
      image: images[0] ?? null,
      product: { id: product.id, name: product.name },
    },
  }
}

const MAX_STOCK = { all: undefined, low: LOW_STOCK_MAX, out: 0 } as const

/** FR-ADM-10: mọi SKU để kiểm kho, ít nhất trước. */
export async function listSkus({
  q,
  stock,
  page,
  limit,
}: SkuListQuery): Promise<Page<SkuListItem>> {
  const filter = { q, maxStock: MAX_STOCK[stock] }
  const [total, rows] = await Promise.all([
    countSkus(filter),
    findSkus(filter, pageWindow({ page, limit })),
  ])
  return toPage(rows.map(toSkuListItem), { page, limit }, total)
}
