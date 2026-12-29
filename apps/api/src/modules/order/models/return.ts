import { DAY_MS } from '../../../shared/models/vietnam-day.ts'

export const RETURN_STATUSES = [
  'REQUESTED',
  'APPROVED',
  'REJECTED',
  'RECEIVED',
  'REFUNDED',
] as const

export type ReturnStatus = (typeof RETURN_STATUSES)[number]

// SRS mục 3.3: chỉ đi tới, không quay lại
const NEXT: Record<ReturnStatus, readonly ReturnStatus[]> = {
  REQUESTED: ['APPROVED', 'REJECTED'],
  // Duyệt rồi vẫn từ chối được: hàng gửi về không đúng như khách nói
  APPROVED: ['RECEIVED', 'REJECTED'],
  REJECTED: [],
  RECEIVED: ['REFUNDED'],
  REFUNDED: [],
}

export const nextReturnStatuses = (from: ReturnStatus): readonly ReturnStatus[] => NEXT[from]

const RETURN_WINDOW_MS = 30 * DAY_MS

/** BR-28: hạn gửi yêu cầu, 30 ngày từ lúc giao. */
export function returnDeadline(deliveredAt: Date): Date {
  return new Date(deliveredAt.getTime() + RETURN_WINDOW_MS)
}

export interface ReturnLine {
  skuId: string
  quantity: number
}

export interface PurchasedLine extends ReturnLine {
  unitPrice: number
}

/** Số còn trả được của mỗi món: số đã mua trừ số nằm trong các yêu cầu không bị từ chối. */
export function returnableQuantities(
  bought: readonly ReturnLine[],
  requests: readonly { status: ReturnStatus; items: readonly ReturnLine[] }[],
): Map<string, number> {
  const left = new Map(bought.map((line) => [line.skuId, line.quantity]))
  const counted = requests.filter((request) => request.status !== 'REJECTED')
  for (const { skuId, quantity } of counted.flatMap((request) => request.items)) {
    left.set(skuId, (left.get(skuId) ?? 0) - quantity)
  }
  return left
}

/**
 * BR-28: hoàn giá món đã trả, trừ phần giảm giá chia theo tỷ lệ; không hoàn phí giao. Làm tròn
 * phần trừ lên, để nhiều lần trả lẻ cộng lại không bao giờ quá số tiền khách đã trả cho hàng.
 */
export function refundAmount(
  order: { subtotal: number; discount: number; items: readonly PurchasedLine[] },
  lines: readonly ReturnLine[],
): number {
  const price = new Map(order.items.map((item) => [item.skuId, item.unitPrice]))
  const value = lines.reduce((sum, line) => sum + (price.get(line.skuId) ?? 0) * line.quantity, 0)
  return value - Math.ceil((order.discount * value) / order.subtotal)
}

/** Nơi nhận tiền hoàn của đơn COD (BR-28). */
export interface BankAccount {
  bank: string
  number: string
  holder: string
}
