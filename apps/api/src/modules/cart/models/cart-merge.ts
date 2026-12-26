import { MAX_CART_LINES, MAX_LINE_QUANTITY } from './cart.ts'

/** Vì sao một dòng của giỏ tạm không vào giỏ, hoặc chỉ vào một phần (FR-CART-06). */
export type MergeReason =
  | 'UNAVAILABLE'
  | 'DROP_ONLY'
  | 'OUT_OF_STOCK'
  | 'INSUFFICIENT_STOCK'
  | 'QUANTITY_LIMIT'
  | 'CART_FULL'

export interface GuestLine {
  skuId: string
  quantity: number
}

export interface MergeSku {
  stock: number
  isActive: boolean
  dropOnly: boolean
}

/** Dòng chỉ vào một phần hay không vào được: `added` < `requested`. */
export interface MergeAdjustment {
  skuId: string
  requested: number
  added: number
  reason: MergeReason
}

export interface MergePlan {
  /** Số lượng mới của các dòng cần ghi; dòng không đổi thì không có ở đây. */
  writes: GuestLine[]
  adjustments: MergeAdjustment[]
}

/**
 * Gộp giỏ tạm vào giỏ server (FR-CART-06): cùng SKU thì cộng dồn, nhưng không vượt 5 một dòng,
 * không vượt tồn kho, không quá 20 dòng (BR-10). Dòng đang có mà đã quá tồn kho thì giữ nguyên,
 * không bớt: giỏ không giữ hàng (BR-04), trang giỏ tự báo dòng đó.
 */
export function planCartMerge(
  guest: readonly GuestLine[],
  current: ReadonlyMap<string, number>,
  skus: ReadonlyMap<string, MergeSku>,
): MergePlan {
  const plan: MergePlan = { writes: [], adjustments: [] }
  let lines = current.size
  for (const line of guest) {
    const had = current.get(line.skuId) ?? 0
    const sku = skus.get(line.skuId)
    const isNew = had === 0
    const outcome =
      isNew && lines >= MAX_CART_LINES
        ? { added: 0, reason: 'CART_FULL' as const }
        : addable(had, line.quantity, sku)
    if (outcome.added > 0) {
      plan.writes.push({ skuId: line.skuId, quantity: had + outcome.added })
      if (isNew) lines += 1
    }
    const { added, reason } = outcome
    if (reason !== null)
      plan.adjustments.push({ skuId: line.skuId, requested: line.quantity, added, reason })
  }
  return plan
}

function addable(
  had: number,
  requested: number,
  sku: MergeSku | undefined,
): { added: number; reason: MergeReason | null } {
  if (sku === undefined || !sku.isActive) return { added: 0, reason: 'UNAVAILABLE' }
  if (sku.dropOnly) return { added: 0, reason: 'DROP_ONLY' }
  const wanted = had + requested
  const limit = Math.min(MAX_LINE_QUANTITY, Math.max(0, sku.stock))
  const added = Math.max(0, Math.min(wanted, limit) - had)
  if (added === requested) return { added, reason: null }
  // Tồn kho là giới hạn chặt hơn 5 thì báo theo tồn kho, để khách biết là do hết hàng
  if (sku.stock < Math.min(wanted, MAX_LINE_QUANTITY)) {
    return { added, reason: sku.stock <= 0 ? 'OUT_OF_STOCK' : 'INSUFFICIENT_STOCK' }
  }
  return { added, reason: 'QUANTITY_LIMIT' }
}
