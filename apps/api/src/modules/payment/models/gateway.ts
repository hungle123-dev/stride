// Cổng thanh toán nhìn từ phía Stride: tiền là VND, không chữ nào của riêng một nhà cung cấp.
// Thêm cổng mới là viết thêm một adapter theo interface này.
import type { Money } from '../../../shared/models/money.ts'

/** SUSPECT: cổng đã trừ tiền nhưng nghi gian lận; chưa phải kết quả cuối (VNPay mã 07). */
export type GatewayOutcome = 'SUCCEEDED' | 'FAILED' | 'SUSPECT'

/** Kết quả cổng báo cho một giao dịch, qua thông báo của cổng hay do mình tra cứu. */
export interface GatewayResult {
  /** Số tiền cổng nói đã thu, VND; để so với số tiền của giao dịch (BR-16) */
  amount: number
  outcome: GatewayOutcome
  /** Mã giao dịch của cổng, cần khi hoàn tiền tay (BR-17) */
  transactionNo: string | null
}

/** Stride làm gì với một kết quả; adapter đổi sang câu trả lời mà cổng của nó đòi. */
export type SettleOutcome = 'recorded' | 'unknown_payment' | 'already_settled' | 'amount_mismatch'

/** Một giao dịch cần mở trang thanh toán (FR-PAY-01). */
export interface CheckoutRequest {
  paymentId: string
  orderCode: string
  amount: Money
  /** Lúc tạo giao dịch; VNPay cần lại đúng giá trị này khi tra cứu. */
  createdAt: Date
  /** Quá hạn này cổng từ chối thanh toán (BR-14). */
  expiresAt: Date
  /** Trang của Stride mà cổng chuyển khách quay về; chỉ để hiển thị (BR-15). */
  returnUrl: string
  clientIp: string | null
}

export interface LookupRequest {
  paymentId: string
  orderCode: string
  paymentCreatedAt: Date
  now: Date
}

export type LookupAnswer =
  | { kind: 'result'; result: GatewayResult }
  /** Cổng chưa có kết quả cuối */
  | { kind: 'unsettled' }
  /** Phản hồi không tin được (sai chữ ký, của giao dịch khác) */
  | { kind: 'rejected' }

export interface PaymentGateway {
  checkoutUrl(request: CheckoutRequest): string
  /** Ném lỗi khi không gọi được cổng. */
  lookup(request: LookupRequest): Promise<LookupAnswer>
}
