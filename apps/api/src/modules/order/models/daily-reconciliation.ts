import type { LookupAnswer } from '../../payment/index.ts'
import type { PaymentState } from './payment.ts'

/** Loại lệch của đối soát ngày (FR-PAY-08). */
export type MismatchKind =
  /** Đơn online ghi đã trả mà không có khoản thu nào */
  | 'PAID_WITHOUT_CHARGE'
  /** Hoàn nhiều hơn số đã thu */
  | 'OVER_REFUNDED'
  /** Stride và cổng ghi kết quả khác nhau */
  | 'STATUS'
  | 'AMOUNT'
  /** Cổng đã hoàn mà Stride chưa ghi lần hoàn nào */
  | 'REFUND_NOT_RECORDED'
  /** Cổng trả lời không dùng được */
  | 'UNREADABLE'

export interface Mismatch {
  kind: MismatchKind
  orderCode: string
  /** null: lệch của cả đơn, không của riêng giao dịch nào */
  paymentId: string | null
}

export interface PaymentToCompare extends PaymentState {
  amount: number
  /** Đơn có lần hoàn nào đã ghi chưa */
  refunded: boolean
}

/** So một giao dịch với câu trả lời của cổng; null là khớp. */
export function comparePayment(
  payment: PaymentToCompare,
  answer: Extract<LookupAnswer, { kind: 'result' | 'unpaid' | 'refunded' | 'rejected' }>,
): MismatchKind | null {
  const charged = payment.status === 'SUCCEEDED'
  if (answer.kind === 'rejected') return 'UNREADABLE'
  if (answer.kind === 'refunded') return payment.refunded ? null : 'REFUND_NOT_RECORDED'
  if (answer.kind === 'unpaid') return charged ? 'STATUS' : null
  const { outcome, amount } = answer.result
  // Thất bại thì không có tiền nào để so
  if (outcome === 'FAILED') return charged ? 'STATUS' : null
  // Đã biết là bị nghi, hay nhân viên đã kiểm (FR-PAY-09), thì không báo lại
  if (outcome === 'SUSPECT' && payment.suspectAt === null) return 'STATUS'
  if (outcome === 'SUCCEEDED' && !charged) return 'STATUS'
  return amount === payment.amount ? null : 'AMOUNT'
}
