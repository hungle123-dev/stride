import type { RequestHandler } from 'express'
import { parseInput } from '../../../shared/http/validate.ts'
import { answerVnpayIpn, vnpayIpnReply } from '../../payment/index.ts'
import * as paymentService from '../services/payment.service.ts'
import { vnpayIpnQuerySchema } from './payment.schema.ts'

/** VNPay chỉ đọc body: luôn trả 200 kèm `RspCode`, kể cả khi từ chối (ADR-0013). */
export const getVnpayIpn: RequestHandler = async (req, res) => {
  const params = parseInput(vnpayIpnQuerySchema, req.query)
  const txnRef = params['vnp_TxnRef']
  let answer: Awaited<ReturnType<typeof answerVnpayIpn>>
  try {
    answer = await answerVnpayIpn(params, (paymentId, result) =>
      paymentService.settlePayment(paymentId, result, new Date()),
    )
  } catch (error) {
    // Lỗi của mình (database, v.v.): trả 99 để VNPay gọi lại, thay vì 500 problem+json họ không đọc
    req.log.error({ err: error, txnRef }, 'vnpay ipn failed')
    res.json(vnpayIpnReply('99'))
    return
  }
  const { code, paymentId, reply } = answer
  // Sai chữ ký hay lệch số tiền (BR-16) là dấu hiệu bị giả mạo hoặc lỗi cấu hình: ghi warn
  const level = code === '97' || code === '04' || code === '99' ? 'warn' : 'info'
  req.log[level]({ rspCode: code, paymentId, txnRef }, 'vnpay ipn')
  res.json(reply)
}
