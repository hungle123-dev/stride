import { randomBytes } from 'node:crypto'
import { SHIPPING_FEES } from '../../../config.ts'
import { AppError, notFound } from '../../../shared/infra/app-error.ts'
import { ordersPlaced } from '../../../shared/infra/metrics.ts'
import { DROP_RATE_LIMIT } from '../../../shared/models/rate-limit.ts'
import { insertOutboxEvent } from '../../../shared/repositories/outbox.repository.ts'
import {
  UniqueViolationError,
  type Db,
} from '../../../shared/repositories/transaction.repository.ts'
import { guardAttempt } from '../../../shared/services/attempt-limit.service.ts'
import { withUserLock } from '../../../shared/services/user-lock.service.ts'
import { findOwnedAddress } from '../../account/index.ts'
import { findLineSkus, orderTotals, toCartLineInput } from '../../cart/index.ts'
import { findDropForPurchase } from '../../catalog/index.ts'
import type { DropOrderInput } from '../http/order.schema.ts'
import { dropRequestHash } from '../models/checkout.ts'
import { orderCode } from '../models/order-code.ts'
import {
  countDropOrders,
  findOrderByIdempotencyKey,
  insertOrder,
} from '../repositories/order.repository.ts'
import { insertPayment } from '../repositories/payment.repository.ts'
import {
  assertExpectedTotal,
  shippingSnapshot,
  takeStock,
  toOrderLine,
} from './order-lines.service.ts'
import type { PlacedOrder } from './order-placement.service.ts'
import { withPaymentUrl } from './payment-link.service.ts'

const WRITE_ATTEMPTS = 3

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
  await guardAttempt(`drop:${purchase.userId}`, purchase.now, DROP_RATE_LIMIT)
  for (let attempt = 1; ; attempt++) {
    try {
      const placed = await withUserLock(purchase.userId, (tx) => placeIn(tx, purchase))
      if (!placed.replayed) ordersPlaced.inc({ payment_method: 'ONLINE' })
      return placed
    } catch (error) {
      // Trùng mã đơn thì sinh mã khác ở lần sau
      if (!(error instanceof UniqueViolationError) || attempt >= WRITE_ATTEMPTS) throw error
    }
  }
}

async function placeIn(tx: Db, purchase: DropPurchase): Promise<PlacedOrder> {
  const { userId, idempotencyKey, dropId, input } = purchase
  const requestHash = dropRequestHash({ dropId, ...input })
  const existing = await findOrderByIdempotencyKey(userId, idempotencyKey, tx)
  if (existing === null) {
    const id = await createDropOrder(tx, purchase, requestHash)
    return { ...(await withPaymentUrl(id, purchase, tx)), replayed: false }
  }
  if (existing.requestHash !== requestHash) {
    throw new AppError('IDEMPOTENCY_KEY_REUSED', {
      detail: 'Idempotency-Key này đã dùng cho một yêu cầu đặt hàng khác.',
    })
  }
  return { ...(await withPaymentUrl(existing.id, purchase, tx)), replayed: true }
}

async function createDropOrder(
  tx: Db,
  purchase: DropPurchase,
  requestHash: string,
): Promise<string> {
  const { userId, dropId, input, now } = purchase
  await assertMayBuy(tx, purchase)
  const line = await dropLine(tx, input.skuId)
  const totals = orderTotals([line], { fees: SHIPPING_FEES, method: input.shippingMethod })
  assertExpectedTotal(input.expectedTotal, totals.total)
  const address = await findOwnedAddress(userId, input.addressId, tx)
  if (address === null) throw notFound('địa chỉ')

  await takeStock([line], tx)
  const { id } = await insertOrder(
    {
      code: orderCode(now, randomBytes(6)),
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
    tx,
  )
  await insertOutboxEvent({ type: 'ORDER_PLACED', orderId: id, payload: {} }, tx)
  await insertPayment({ orderId: id, amount: totals.total }, tx)
  return id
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

async function dropLine(tx: Db, skuId: string) {
  const [sku] = await findLineSkus([skuId], tx)
  if (sku === undefined) throw notFound('size này')
  const row = { quantity: 1, sku }
  if (!toCartLineInput(row).isActive) {
    throw new AppError('ITEM_UNAVAILABLE', { detail: 'Sản phẩm này đã ngừng bán.' })
  }
  return toOrderLine(row)
}
