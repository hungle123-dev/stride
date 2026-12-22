import { toPage, type Page } from '../models/page.ts'
import {
  countLowStock,
  findLowStock,
  findSkuStock,
  setStockIfVersion,
  type LowStockRow,
  type SkuStockRow,
} from '../repositories/sku.repository.ts'
import { AppError } from '../utils/app-error.ts'
import type { LowStockQuery, SetStockInput } from '../validators/inventory.schema.ts'

export type SkuStock = SkuStockRow
export type LowStockSku = LowStockRow

/**
 * FR-ADM-03: đặt tồn kho theo `version` nhân viên đang thấy. `version` đã cũ thì trả 409 kèm
 * số hiện tại, để nhân viên xem lại rồi nhập tiếp, không ghi đè lên một đơn vừa trừ kho.
 */
export async function setStock(skuId: string, input: SetStockInput): Promise<SkuStock> {
  const written = await setStockIfVersion(skuId, input.stock, input.version)
  const current = await findSkuStock(skuId)
  if (current === null) throw new AppError('NOT_FOUND', 404, { detail: 'Không tìm thấy SKU' })
  if (!written) {
    throw new AppError('VERSION_CONFLICT', 409, {
      detail: `Tồn kho vừa thay đổi, hiện còn ${current.stock}. Hãy kiểm tra rồi nhập lại.`,
      errors: [{ stock: current.stock, version: current.version }],
    })
  }
  return current
}

/** FR-ADM-04: SKU đang bán có tồn ≤ ngưỡng, ít nhất trước. */
export async function listLowStock(query: LowStockQuery): Promise<Page<LowStockSku>> {
  const { threshold, page, limit } = query
  const [total, rows] = await Promise.all([
    countLowStock(threshold),
    findLowStock(threshold, { skip: (page - 1) * limit, take: limit }),
  ])
  return toPage(rows, { page, limit }, total)
}
