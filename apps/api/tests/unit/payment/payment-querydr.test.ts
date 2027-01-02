import { describe, expect, it } from 'vitest'
import { canRetryPayment } from '../../../src/modules/order/models/payment.ts'
import {
  querydrAnswer,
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

  const answer = (fields: Record<string, string>) =>
    querydrAnswer(signed({ vnp_TxnRef: TXN, vnp_ResponseCode: '00', ...fields }), {
      txnRef: TXN,
      hashSecret: merchant.hashSecret,
    })

  it.each([
    ['00', 'SUCCEEDED'],
    ['02', 'FAILED'],
    ['04', 'SUSPECT'],
    ['07', 'SUSPECT'],
  ])('FR-PAY-06: reads transaction status %s as %s', (status, outcome) => {
    const fields = { vnp_TransactionStatus: status, vnp_Amount: '1000000' }
    expect(answer({ ...fields, vnp_TransactionNo: 'T1' })).toEqual({
      kind: 'result',
      result: { amount: 10_000, outcome, transactionNo: 'T1' },
    })
    expect(answer(fields)).toMatchObject({ result: { transactionNo: null } })
  })

  it.each([
    ['not paid yet', { vnp_TransactionStatus: '01' }, 'unpaid'],
    ['being refunded', { vnp_TransactionStatus: '05' }, 'refunded'],
    ['refund sent to the bank', { vnp_TransactionStatus: '06' }, 'refunded'],
    ['refund refused', { vnp_TransactionStatus: '09' }, 'refunded'],
    ['full refund', { vnp_TransactionStatus: '00', vnp_TransactionType: '02' }, 'refunded'],
    ['partial refund', { vnp_TransactionStatus: '00', vnp_TransactionType: '03' }, 'refunded'],
    ['an unknown status', { vnp_TransactionStatus: '88' }, 'rejected'],
  ])('FR-PAY-06: %s has no charge to record', (_case, fields, kind) => {
    expect(answer(fields)).toEqual({ kind })
  })

  it.each([
    ['91', { kind: 'unpaid' }],
    ['94', { kind: 'too_soon' }],
    ['02', { kind: 'misconfigured', code: '02' }],
    ['03', { kind: 'misconfigured', code: '03' }],
    ['97', { kind: 'misconfigured', code: '97' }],
    ['99', { kind: 'rejected' }],
    ['00', { kind: 'rejected' }],
  ])('FR-PAY-06: an unsigned answer with code %s is %o', (code, expected) => {
    const unsigned = { vnp_ResponseCode: code, vnp_TxnRef: TXN, vnp_TransactionStatus: '00' }
    expect(querydrAnswer(unsigned, { txnRef: TXN, hashSecret: merchant.hashSecret })).toEqual(
      expected,
    )
  })
})
