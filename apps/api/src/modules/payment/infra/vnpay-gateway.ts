import { randomUUID } from 'node:crypto'
import { config, VNPAY_MERCHANT } from '../../../config.ts'
import { logger } from '../../../shared/infra/logger.ts'
import { gatewayCalls } from '../../../shared/infra/metrics.ts'
import type {
  GatewayResult,
  LookupAnswer,
  PaymentGateway,
  SettleOutcome,
} from '../models/gateway.ts'
import {
  paymentIdFromTxnRef,
  querydrAnswer,
  vnpayIpnReply,
  vnpayIpnResult,
  vnpayPaymentUrl,
  vnpayQuerydrRequest,
  vnpaySignatureValid,
  vnpayTxnRef,
  type VnpayIpnCode,
} from '../models/vnpay.ts'
import { createGatewayCircuit } from './gateway-circuit.ts'
import { postVnpayApi, serverIpv4 } from './vnpay-api.ts'

type Post = (body: Record<string, string>) => Promise<Record<string, string>>

/**
 * VNPay làm cổng thanh toán (ADR-0013). Mọi lần tra cứu đi qua ngắt mạch ở đây, nên nơi gọi không
 * phải tự nhớ. `post` truyền vào được để test không gọi ra ngoài.
 */
export function createVnpayGateway(
  post: Post = (body) => postVnpayApi(config.VNPAY_API_URL, body),
): PaymentGateway {
  const circuit = createGatewayCircuit()
  const isAvailable = (now: Date) => {
    if (!circuit.isOpen(now)) return true
    gatewayCalls.inc({ result: 'skipped' })
    return false
  }
  return {
    checkoutUrl: (request) => vnpayPaymentUrl(request, VNPAY_MERCHANT),
    isAvailable,
    lookup: async (request) => {
      if (!isAvailable(request.now)) return { kind: 'unavailable' }
      const requestId = randomUUID().replaceAll('-', '')
      const input = { ...request, requestId, serverIp: serverIpv4() }
      let response: Record<string, string>
      try {
        response = await post(vnpayQuerydrRequest(input, VNPAY_MERCHANT))
      } catch (error) {
        circuit.record(false, request.now)
        gatewayCalls.inc({ result: 'error' })
        logger.warn({ err: error, paymentId: request.paymentId }, 'payment gateway unreachable')
        return { kind: 'unavailable' }
      }
      circuit.record(true, request.now)
      const txnRef = vnpayTxnRef(request.paymentId)
      const answer = querydrAnswer(response, { txnRef, hashSecret: VNPAY_MERCHANT.hashSecret })
      report(answer, request.paymentId)
      return answer
    },
  }
}

/** Số liệu cho cảnh báo; loại cần người xem thì thêm một dòng log để biết là giao dịch nào. */
function report(answer: LookupAnswer, paymentId: string): void {
  const misconfigured = answer.kind === 'misconfigured'
  gatewayCalls.inc({ result: misconfigured ? 'misconfigured' : 'ok' })
  if (misconfigured) logger.error({ paymentId, code: answer.code }, 'payment gateway misconfigured')
  if (answer.kind === 'rejected') logger.warn({ paymentId }, 'payment gateway answer rejected')
}

const IPN_CODE: Record<SettleOutcome, VnpayIpnCode> = {
  recorded: '00',
  unknown_payment: '01',
  already_settled: '02',
  amount_mismatch: '04',
}

/**
 * Trả lời một IPN: kiểm chữ ký, đọc kết quả, giao cho `settle` ghi nhận (FR-PAY-02 → 04). Trang
 * quay về của khách không bao giờ đi qua đây (BR-15).
 */
export async function answerVnpayIpn(
  params: Record<string, string>,
  settle: (paymentId: string, result: GatewayResult) => Promise<SettleOutcome>,
) {
  const answer = (code: VnpayIpnCode, paymentId: string | null) => ({
    code,
    paymentId,
    reply: vnpayIpnReply(code),
  })
  if (!vnpaySignatureValid(params, VNPAY_MERCHANT.hashSecret)) return answer('97', null)
  const paymentId = paymentIdFromTxnRef(params['vnp_TxnRef'] ?? '')
  if (paymentId === null) return answer('01', null)
  const result = vnpayIpnResult(params)
  if (result === null) return answer('99', paymentId)
  return answer(IPN_CODE[await settle(paymentId, result)], paymentId)
}
