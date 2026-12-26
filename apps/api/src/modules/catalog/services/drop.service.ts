import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { findDropForPurchaseById } from '../repositories/drop.repository.ts'

export interface DropForPurchase {
  opensAt: Date
  endsAt: Date
  /** Các size đang bán của phối màu */
  skuIds: string[]
}

export async function findDropForPurchase(id: string, db: Db): Promise<DropForPurchase | null> {
  const drop = await findDropForPurchaseById(id, db)
  if (drop === null) return null
  const { opensAt, endsAt, colorway } = drop
  return { opensAt, endsAt, skuIds: colorway.skus.map((sku) => sku.id) }
}
