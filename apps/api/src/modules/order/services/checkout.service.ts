import { SHIPPING_FEES } from '../../../config.ts'
import { AppError } from '../../../shared/infra/app-error.ts'
import { shippingOptions, type ShippingOption } from '../../../shared/models/shipping.ts'
import type { Db } from '../../../shared/repositories/transaction.repository.ts'
import { findCartLines, orderTotals, toCartLineInput, type CartLineRow } from '../../cart/index.ts'
import type { CheckoutQuoteInput } from '../http/order.schema.ts'
import { fitsAmountColumns } from '../models/checkout.ts'
import { discountedTotals } from '../models/promo-code.ts'
import { toOrderLine } from './order-lines.service.ts'
import { forgivePromoLookup, getPromoPercent, guardPromoLookup } from './promo-code.service.ts'

interface Checkout {
  userId: string
  input: CheckoutQuoteInput
  now: Date
}

/** Tổng tiền của đơn nếu đặt bây giờ. Báo giá và đặt hàng dùng chung để không lệch nhau (BR-06). */
export async function priceCheckout({ userId, input, now }: Checkout, db?: Db) {
  const rows = await findCartLines(userId, now, db)
  assertOrderable(rows)
  const lines = rows.map(toOrderLine)
  const totals = orderTotals(lines, { fees: SHIPPING_FEES, method: input.shippingMethod })
  const promoCode = input.promoCode ?? null
  const percent =
    promoCode === null ? 0 : await getPromoPercent({ code: promoCode, userId, now }, db)
  const payable = discountedTotals(totals, percent)
  if (!fitsAmountColumns(payable)) throw new AppError('ORDER_TOTAL_LIMIT')
  return { lines, promoCode, percent, totals: payable }
}

export type CheckoutQuote = Awaited<ReturnType<typeof priceCheckout>>['totals'] & {
  shippingMethod: CheckoutQuoteInput['shippingMethod']
  promoCode: string | null
  shippingOptions: ShippingOption[]
}

/** FR-ORD-12, FR-ORD-13: báo giá cho giỏ hiện tại. Không ghi gì, không giữ hàng hay lượt mã. */
export async function quoteCheckout(checkout: Checkout): Promise<CheckoutQuote> {
  await guardPromoLookup(checkout.userId, checkout.input.promoCode ?? undefined, checkout.now)
  const { totals, promoCode } = await priceCheckout(checkout)
  await forgivePromoLookup(checkout.userId, promoCode ?? undefined)
  return {
    ...totals,
    shippingMethod: checkout.input.shippingMethod,
    promoCode,
    shippingOptions: shippingOptions(SHIPPING_FEES),
  }
}

/** FR-ORD-07: giỏ rỗng hoặc có dòng ngừng bán thì không đặt được. */
function assertOrderable(rows: CartLineRow[]): void {
  if (rows.length === 0) throw new AppError('CART_EMPTY', { detail: 'Giỏ hàng đang trống.' })
  const dropOnly = rows.filter((row) => toCartLineInput(row).dropOnly)
  if (dropOnly.length > 0) {
    throw new AppError('DROP_ONLY', {
      detail: 'Giỏ có sản phẩm chỉ bán theo đợt mở bán. Hãy bỏ ra trước khi đặt.',
      errors: dropOnly.map((row) => ({ skuId: row.sku.id })),
    })
  }
  const unavailable = rows.filter((row) => !toCartLineInput(row).isActive)
  if (unavailable.length > 0) {
    throw new AppError('ITEM_UNAVAILABLE', {
      detail: 'Giỏ có sản phẩm đã ngừng bán. Hãy bỏ ra trước khi đặt.',
      errors: unavailable.map((row) => ({ skuId: row.sku.id })),
    })
  }
}
