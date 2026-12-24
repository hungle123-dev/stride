import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import type { LowStockQuery, SetStockInput } from '../http/inventory.schema.ts'
import {
  countLowStock,
  findLowStock,
  findSkuStock,
  setStockIfVersion,
  type LowStockRow,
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
