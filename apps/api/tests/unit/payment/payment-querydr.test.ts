import { describe, expect, it } from 'vitest'
import { canRetryPayment } from '../../../src/modules/order/models/payment.ts'
import {
  querydrResult,
  vnpayIpnReply,
  vnpayOutcome,
  vnpayQuerydrRequest,
  vnpayQuerydrResponseValid,
  vnpaySign,
} from '../../../src/modules/payment/models/vnpay.ts'

const merchant = { tmnCode: 'TEST0001', hashSecret: 'S'.repeat(32) }
const TXN = '01968a2b00007000800000000000000a'

describe('canRetryPayment', () => {
  const order = {
    status: 'PENDING',
    paymentMethod: 'ONLINE',
    paymentStatus: 'UNPAID',
    createdAt: new Date('2026-12-23T10:00:00Z'),
  } as const
  const ttl = 15 * 60_000

  it('FR-PAY-05: retries a pending online order that is unpaid and still in time', () => {
    expect(canRetryPayment(order, new Date('2026-12-23T10:14:59Z'), ttl)).toBe(true)
  })

  it.each([
    ['at the deadline', order, '2026-12-23T10:15:00Z'],
    ['after it is paid', { ...order, paymentStatus: 'PAID' }, '2026-12-23T10:01:00Z'],
    ['for cash on delivery', { ...order, paymentMethod: 'COD' }, '2026-12-23T10:01:00Z'],
    ['once confirmed', { ...order, status: 'CONFIRMED' }, '2026-12-23T10:01:00Z'],
  ] as const)('FR-PAY-05, BR-14: refuses %s', (_case, input, now) => {
    expect(canRetryPayment(input, new Date(now), ttl)).toBe(false)
  })
})

describe('vnpayOutcome', () => {
  it.each([
    ['00', '00', 'SUCCEEDED'],
    ['00', '02', 'FAILED'],
    ['24', '00', 'FAILED'],
    ['24', '02', 'FAILED'],
  ] as const)('FR-PAY-03: response %s with status %s is %s', (response, status, outcome) => {
    expect(vnpayOutcome({ vnp_ResponseCode: response, vnp_TransactionStatus: status })).toBe(
      outcome,
    )
  })
})

describe('vnpayIpnReply', () => {
  it.each([
    ['00', 'Confirm Success'],
    ['01', 'Order not found'],
    ['02', 'Order already confirmed'],
    ['04', 'Invalid amount'],
    ['97', 'Invalid signature'],
  ] as const)('FR-PAY-02: answers %s with "%s"', (code, message) => {
    expect(vnpayIpnReply(code)).toEqual({ RspCode: code, Message: message })
  })
})

describe('querydr', () => {
  it('FR-PAY-06: signs the request fields joined by | in the order VNPay checks', () => {
    const body = vnpayQuerydrRequest(
      {
        paymentId: '01968a2b-0000-7000-8000-00000000000a',
        orderCode: 'STR-261223-ABC123',
        paymentCreatedAt: new Date('2026-12-23T03:00:00Z'),
        requestId: 'req-1',
        now: new Date('2026-12-23T03:06:00Z'),
        serverIp: '10.0.0.1',
      },
      merchant,
    )

    const { vnp_SecureHash: hash, ...fields } = body
    expect(fields).toEqual({
      vnp_RequestId: 'req-1',
      vnp_Version: '2.1.0',
      vnp_Command: 'querydr',
      vnp_TmnCode: 'TEST0001',
      vnp_TxnRef: TXN,
      vnp_TransactionDate: '20261223100000',
      vnp_CreateDate: '20261223100600',
      vnp_IpAddr: '10.0.0.1',
      vnp_OrderInfo: 'Tra cuu don STR-261223-ABC123',
    })
    expect(hash).toBe(vnpaySign(Object.values(fields).join('|'), merchant.hashSecret))
  })

  /** Phản hồi như VNPay ký: 15 trường theo thứ tự, trường vắng ký như chuỗi rỗng. */
  function signed(fields: Record<string, string>) {
    const order = [
      'vnp_ResponseId',
      'vnp_Command',
      'vnp_ResponseCode',
      'vnp_Message',
      'vnp_TmnCode',
      'vnp_TxnRef',
      'vnp_Amount',
      'vnp_BankCode',
      'vnp_PayDate',
      'vnp_TransactionNo',
      'vnp_TransactionType',
      'vnp_TransactionStatus',
      'vnp_OrderInfo',
      'vnp_PromotionCode',
      'vnp_PromotionAmount',
    ]
    const data = order.map((name) => fields[name] ?? '').join('|')
    return { ...fields, vnp_SecureHash: vnpaySign(data, merchant.hashSecret).toUpperCase() }
  }
  const response = signed({
    vnp_ResponseId: 'r1',
    vnp_Command: 'querydr',
    vnp_ResponseCode: '00',
    vnp_TxnRef: TXN,
    vnp_Amount: '1000000',
    vnp_TransactionStatus: '00',
  })

  it('FR-PAY-06: accepts a response VNPay signed for this transaction, in any letter case', () => {
    expect(vnpayQuerydrResponseValid(response, TXN, merchant.hashSecret)).toBe(true)
  })

  it.each([
    ['a changed field', { ...response, vnp_Amount: '1' }, TXN],
    ['a missing signature', { ...response, vnp_SecureHash: '' }, TXN],
    ['a short signature', { ...response, vnp_SecureHash: 'ab' }, TXN],
    ['another transaction', response, '01968a2b00007000800000000000000b'],
  ])('FR-PAY-06: rejects %s', (_case, input, txnRef) => {
    expect(vnpayQuerydrResponseValid(input, txnRef, merchant.hashSecret)).toBe(false)
  })

  it.each([
    [{ vnp_ResponseCode: '00', vnp_TransactionStatus: '00' }, 'SUCCEEDED', 'T1'],
    [{ vnp_ResponseCode: '00', vnp_TransactionStatus: '02' }, 'FAILED', null],
  ] as const)('FR-PAY-06: reads a final result %o as %s', (codes, outcome, transactionNo) => {
    const result = querydrResult({
      ...codes,
      vnp_Amount: '1000000',
      vnp_TransactionNo: transactionNo ?? '',
    })
    expect(result).toEqual({ vnpAmount: '1000000', outcome, transactionNo })
  })

  it.each([
    { vnp_ResponseCode: '91', vnp_TransactionStatus: '00' },
    { vnp_ResponseCode: '00', vnp_TransactionStatus: '01' },
    { vnp_ResponseCode: '00', vnp_TransactionStatus: '04' },
  ])('FR-PAY-06: waits when VNPay has no final result yet (%o)', (codes) => {
    expect(querydrResult(codes)).toBeNull()
  })

  it('FR-PAY-06: an answer without amount still reads as an empty amount', () => {
    expect(querydrResult({ vnp_ResponseCode: '00', vnp_TransactionStatus: '00' })).toEqual({
      vnpAmount: '',
      outcome: 'SUCCEEDED',
      transactionNo: null,
    })
  })
})
