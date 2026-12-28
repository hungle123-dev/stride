import type { RequestHandler } from 'express'
import { parseInput } from '../../../shared/http/validate.ts'
import { answerVnpayIpn } from '../../payment/index.ts'
import * as paymentService from '../services/payment.service.ts'
import { vnpayIpnQuerySchema } from './payment.schema.ts'

/** VNPay chỉ đọc body: luôn trả 200 kèm `RspCode`, kể cả khi từ chối (ADR-0013). */
export const getVnpayIpn: RequestHandler = async (req, res) => {
  const params = parseInput(vnpayIpnQuerySchema, req.query)
  const { code, paymentId, reply } = await answerVnpayIpn(params, paymentService.settlePayment)
  // Sai chữ ký hay lệch số tiền (BR-16) là dấu hiệu bị giả mạo hoặc lỗi cấu hình: ghi warn
  const level = code === '97' || code === '04' || code === '99' ? 'warn' : 'info'
  req.log[level]({ rspCode: code, paymentId, txnRef: params['vnp_TxnRef'] }, 'vnpay ipn')
  res.json(reply)
}
