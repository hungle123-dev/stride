import { AppError } from '../../../shared/infra/app-error.ts'
import type { Money } from '../../../shared/models/money.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import type { AddressRow } from '../../account/index.ts'
import { priceLine, toCartLineInput, type CartLineRow } from '../../cart/index.ts'
import { decrementStock, findStocks } from '../../catalog/index.ts'
import { bySkuId } from '../models/lock-order.ts'
import type { NewOrderLine } from '../repositories/order.repository.ts'

// Phần dựng đơn từ giỏ: bản chụp địa chỉ, bản chụp từng dòng và trừ kho

/** Bản chụp địa chỉ lúc đặt: sửa sổ địa chỉ sau đó không đổi đơn. */
export function shippingSnapshot(address: AddressRow) {
  return {
    shipRecipientName: address.recipientName,
    shipPhone: address.phone,
    shipProvince: address.province,
    shipDistrict: address.district,
    shipWard: address.ward,
    shipStreet: address.street,
  }
}

/** Bản chụp một dòng lúc đặt (BR-11), giá do server tính (BR-06). */
export function toOrderLine(row: CartLineRow): NewOrderLine & { lineTotal: Money } {
  const { sku, quantity } = row
  const { unitPrice, lineTotal } = priceLine(toCartLineInput(row))
  return {
    skuId: sku.id,
    productName: sku.colorway.product.name,
    colorwayName: sku.colorway.name,
    styleCode: sku.colorway.styleCode,
    size: sku.size,
    imageUrl: sku.colorway.images[0]?.url ?? null,
    unitPrice,
    quantity,
    lineTotal,
  }
}

/**
 * Trừ kho theo `sku_id` tăng dần (04-database mục 5): hai đơn chứa cùng các SKU luôn khoá
 * theo cùng một thứ tự nên không deadlock (TC-ORD-05). Thiếu dòng nào thì báo hết các dòng
 * thiếu, và lỗi làm transaction rollback những dòng đã trừ.
 */
export async function takeStock(lines: NewOrderLine[], tx: Db): Promise<void> {
  const sorted = lines.toSorted(bySkuId)
  const short: NewOrderLine[] = []
  for (const line of sorted) {
    if (!(await decrementStock(line.skuId, line.quantity, tx))) short.push(line)
  }
  if (short.length === 0) return
  const stocks = await findStocks(
    short.map((line) => line.skuId),
    tx,
  )
  throw new AppError('OUT_OF_STOCK', {
    detail: short
      .map(
        (line) =>
          `Size ${line.size} của ${line.productName} (${line.colorwayName}) chỉ còn ${stocks.get(line.skuId) ?? 0}.`,
      )
      .join(' '),
    errors: short.map((line) => ({
      skuId: line.skuId,
      requested: line.quantity,
      available: stocks.get(line.skuId) ?? 0,
    })),
  })
}

/** FR-ORD-03: khách phải thấy đúng tổng tiền sẽ trả trước khi đơn được tạo (BR-06). */
export function assertExpectedTotal(expectedTotal: number, total: number): void {
  if (total === expectedTotal) return
  throw new AppError('PRICE_CHANGED', {
    detail: 'Giá đã thay đổi. Hãy xem lại đơn hàng.',
    errors: [{ expectedTotal, total }],
  })
}
