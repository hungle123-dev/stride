// Cổng thanh toán nhìn từ phía Stride: tiền là VND, không chữ nào của riêng một nhà cung cấp.
// Thêm cổng mới là viết thêm một adapter theo interface này.
import type { Money } from '../../../shared/models/money.ts'

/** SUSPECT: khách đã bị trừ tiền nhưng chưa có kết quả cuối (VNPay mã 07, trạng thái 04). */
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

interface LookupRequest {
  paymentId: string
  orderCode: string
  paymentCreatedAt: Date
  now: Date
}

/**
 * Câu trả lời khi hỏi cổng về một giao dịch. Chỉ `result` được phép đổi trạng thái thanh toán
 * (BR-15); các loại khác cho người gọi biết nên huỷ, đợi hay gọi người xem.
 */
export type LookupAnswer =
  | { kind: 'result'; result: GatewayResult }
  /** Khách chưa trả: chưa xong, hay chưa từng mở trang thanh toán */
  | { kind: 'unpaid' }
  /** Giao dịch đã đi vào quy trình hoàn tiền ở cổng */
  | { kind: 'refunded' }
  /** Vừa hỏi giao dịch này xong, cổng chưa cho hỏi lại */
  | { kind: 'too_soon' }
  /** Cổng không nhận mã website, khoá ký hay dữ liệu của mình: hỏi lại cũng vậy, phải sửa cấu hình */
  | { kind: 'misconfigured'; code: string }
  /** Không tin được (sai chữ ký, của giao dịch khác) hay mã lạ: cần người xem */
  | { kind: 'rejected' }
  /** Không gọi được cổng, hoặc đang ngắt mạch */
  | { kind: 'unavailable' }

export interface PaymentGateway {
  checkoutUrl(request: CheckoutRequest): string
  /** false khi đang ngắt mạch: `lookup` lúc này chắc chắn trả `unavailable`. */
  isAvailable(now: Date): boolean
  lookup(request: LookupRequest): Promise<LookupAnswer>
}
