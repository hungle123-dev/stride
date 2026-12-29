import { config, SHIPPING_FEES } from '../../../config.ts'
import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { createSharedLimiter } from '../../../shared/infra/shared-limiter.ts'
import { DROP_RATE_LIMIT } from '../../../shared/models/rate-limit.ts'
import { type Db } from '../../../shared/repositories/transaction.repository.ts'
import { guardAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { findOwnedAddress } from '../../account/index.ts'
import { findLineSkus, orderTotals, toCartLineInput } from '../../cart/index.ts'
import { findDropForPurchase, findStocks } from '../../catalog/index.ts'
import type { DropOrderInput } from '../http/order.schema.ts'
import { dropRequestHash } from '../models/checkout.ts'
import { countDropOrders, findOrderByIdempotencyKey } from '../repositories/order.repository.ts'
import {
  assertExpectedTotal,
  shippingSnapshot,
  takeStock,
  toOrderLine,
} from './order-lines.service.ts'
import { placeOnce, saveOrder, type PlacedOrder } from './place-once.service.ts'

// Chạy cùng lúc nửa pool, nửa còn lại cho người đang xem hàng (DROP-03, số đo ở docs/11).
// Đã có 1.000 người chờ thì trả 503: xếp thêm chỉ chờ lâu rồi hết giờ.
const inTurn = createSharedLimiter(
  'drop',
  Math.max(1, Math.floor(config.DATABASE_POOL_SIZE / 2)),
  1000,
)

export interface DropPurchase {
  userId: string
  dropId: string
  idempotencyKey: string
  input: DropOrderInput
  now: Date
  clientIp: string | null
}

/**
 * FR-DROP-03: mua ngay một đôi ở đợt mở bán. Đơn ONLINE vừa tạo chính là suất giữ: quá hạn chưa
 * trả thì job BR-14 huỷ đơn và trả kho (ADR-0026).
 */
export async function placeDropOrder(purchase: DropPurchase): Promise<PlacedOrder> {
  const { userId, idempotencyKey, dropId, input, now } = purchase
  // Xếp hàng trước khi đọc database; người chờ lâu thấy ngay là đã hết
  return inTurn(async () => {
    // Gửi lại đơn đã tạo không tính là lần bấm mới (FR-ORD-04)
    if ((await findOrderByIdempotencyKey(userId, idempotencyKey)) === null)
      await guardAttempt(`drop:${userId}`, now, DROP_RATE_LIMIT)
    await assertNotSoldOut(purchase)
    const requestHash = dropRequestHash({ dropId, ...input })
    return placeOnce(purchase, requestHash, (tx) => createDropOrder(tx, purchase, requestHash))
  })
}

/**
 * Lúc mở bán phần lớn người bấm nhận "hết suất": đọc một câu rồi trả lời, không giữ kết nối cho
 * transaction và khoá (DROP-03). Key đã có đơn thì đi tiếp để nhận lại đơn đó.
 */
async function assertNotSoldOut({ userId, idempotencyKey, input }: DropPurchase): Promise<void> {
  const { skuId } = input
  if ((await findStocks([skuId])).get(skuId) !== 0) return
  if ((await findOrderByIdempotencyKey(userId, idempotencyKey)) !== null) return
  throw new AppError('OUT_OF_STOCK', {
    detail: 'Size này đã hết suất.',
    errors: [{ skuId, requested: 1, available: 0 }],
  })
}

async function createDropOrder(
  tx: Db,
  purchase: DropPurchase,
  requestHash: string,
): Promise<string> {
  const { userId, dropId, input, now } = purchase
  await assertMayBuy(tx, purchase)
  const line = await dropLine(tx, input.skuId, purchase.now)
  const totals = orderTotals([line], { fees: SHIPPING_FEES, method: input.shippingMethod })
  assertExpectedTotal(input.expectedTotal, totals.total)
  const address = await findOwnedAddress(userId, input.addressId, tx)
  if (address === null) throw notFound('địa chỉ')

  await takeStock([line], tx)
  return saveOrder(
    {
      userId,
      dropId,
      paymentMethod: 'ONLINE',
      shippingMethod: input.shippingMethod,
      ...totals,
      discount: 0,
      promoCode: null,
      ...shippingSnapshot(address),
      note: null,
      idempotencyKey: purchase.idempotencyKey,
      requestHash,
      lines: [line],
    },
    now,
    tx,
  )
}

/** Đợt đang mở, size thuộc đợt và khách chưa mua đợt này. Khoá khách nên đếm không bị chen. */
async function assertMayBuy(tx: Db, { userId, dropId, input, now }: DropPurchase): Promise<void> {
  const drop = await findDropForPurchase(dropId, tx)
  if (drop === null) throw notFound('đợt mở bán')
  if (now < drop.opensAt || now >= drop.endsAt) throw new AppError('DROP_NOT_OPEN')
  if (!drop.skuIds.includes(input.skuId)) throw notFound('size này')
  if ((await countDropOrders(dropId, userId, tx)) > 0) {
    throw new AppError('DROP_LIMIT', { detail: 'Bạn đã mua ở đợt này rồi.' })
  }
}

async function dropLine(tx: Db, skuId: string, now: Date) {
  const [sku] = await findLineSkus([skuId], now, tx)
  if (sku === undefined) throw notFound('size này')
  const row = { quantity: 1, sku }
  if (!toCartLineInput(row).isActive) {
    throw new AppError('ITEM_UNAVAILABLE', { detail: 'Sản phẩm này đã ngừng bán.' })
  }
  return toOrderLine(row)
}
