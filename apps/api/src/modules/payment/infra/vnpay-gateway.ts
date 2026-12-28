import { randomUUID } from 'node:crypto'
import { config, VNPAY_MERCHANT } from '../../../config.ts'
import type { GatewayResult, PaymentGateway, SettleOutcome } from '../models/gateway.ts'
import {
  paymentIdFromTxnRef,
  querydrResult,
  vnpayIpnReply,
  vnpayIpnResult,
  vnpayPaymentUrl,
  vnpayQuerydrRequest,
  vnpayQuerydrResponseValid,
  vnpaySignatureValid,
  vnpayTxnRef,
  type VnpayIpnCode,
} from '../models/vnpay.ts'
import { postVnpayApi, serverIpv4 } from './vnpay-api.ts'

type Post = (body: Record<string, string>) => Promise<Record<string, string>>

/** VNPay làm cổng thanh toán (ADR-0013). `post` truyền vào được để test không gọi ra ngoài. */
export function createVnpayGateway(
  post: Post = (body) => postVnpayApi(config.VNPAY_API_URL, body),
): PaymentGateway {
  return {
    checkoutUrl: (request) => vnpayPaymentUrl(request, VNPAY_MERCHANT),
    lookup: async (request) => {
      const requestId = randomUUID().replaceAll('-', '')
      const input = { ...request, requestId, serverIp: serverIpv4() }
      const response = await post(vnpayQuerydrRequest(input, VNPAY_MERCHANT))
      const txnRef = vnpayTxnRef(request.paymentId)
      // BR-15: chỉ kết quả VNPay ký mới được đổi trạng thái thanh toán
      if (!vnpayQuerydrResponseValid(response, txnRef, VNPAY_MERCHANT.hashSecret))
        return { kind: 'rejected' }
      const result = querydrResult(response)
      return result === null ? { kind: 'unsettled' } : { kind: 'result', result }
    },
  }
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
