import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { pageWindow, toPage, type Page } from '../../../shared/models/page.ts'
import { runInTransaction } from '../../../shared/repositories/transaction.repository.ts'
import { recordAudit } from '../../audit/index.ts'
import type { SetStockInput, SkuListQuery } from '../http/inventory.schema.ts'
import { LOW_STOCK_MAX } from '../models/stock-status.ts'
import {
  countSkus,
  findSkuLabelById,
  findSkus,
  lockSkuStockById,
  updateStock,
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

/**
 * FR-ADM-03: đặt tồn kho theo `version` nhân viên đang thấy. `version` đã cũ thì trả 409 kèm
 * số hiện tại, để nhân viên xem lại rồi nhập tiếp, không ghi đè lên một đơn vừa trừ kho.
 */
export function setStock(skuId: string, input: SetStockInput, actorId: string): Promise<SkuStock> {
  return runInTransaction(async (tx) => {
    const current = await lockSkuStockById(skuId, tx)
    if (current === null) throw notFound('SKU')
    if (current.version !== input.version) {
      throw new AppError('VERSION_CONFLICT', {
        detail: `Tồn kho vừa thay đổi, hiện còn ${current.stock}. Hãy kiểm tra rồi nhập lại.`,
        errors: [{ stock: current.stock, version: current.version }],
      })
    }
    const written = await updateStock(skuId, input.stock, tx)
    const targetLabel = await findSkuLabelById(skuId, tx)
    const before = { stock: current.stock }
    const log = { actorId, targetId: skuId, targetLabel, before, after: { stock: input.stock } }
    await recordAudit({ ...log, action: 'sku.stock' }, tx)
    return written
  })
}

export interface SkuListItem extends SkuStock {
  /** Số nằm trong đơn chưa giao cho vận chuyển: còn trên kệ, không còn bán được */
  awaiting: number
  /** false: size, phối màu hoặc sản phẩm đang ẩn */
  isActive: boolean
  colorway: {
    id: string
    styleCode: string
    name: string
    image: { url: string; alt: string } | null
    product: { id: string; name: string }
  }
}

function toSkuListItem({ colorway, orderItems, ...sku }: SkuListRow): SkuListItem {
  const { images, isActive, product, ...rest } = colorway
  return {
    ...sku,
    awaiting: orderItems.reduce((sum, item) => sum + item.quantity, 0),
    isActive: sku.isActive && isActive && product.isActive,
    colorway: {
      ...rest,
      image: images[0] ?? null,
      product: { id: product.id, name: product.name },
    },
  }
}

const MAX_STOCK = { all: undefined, low: LOW_STOCK_MAX, out: 0 } as const

/** FR-ADM-04, 10: mọi SKU để kiểm kho, ít nhất trước. */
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
