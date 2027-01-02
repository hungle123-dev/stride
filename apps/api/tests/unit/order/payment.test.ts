import { describe, expect, it } from 'vitest'
import {
  awaitsPayment,
  expiredRecheckWindows,
  LOOKUP_INTERVAL_MS,
  nextPaymentStatus,
  paymentDueAt,
} from '../../../src/modules/order/models/payment.ts'
import type { CheckoutRequest } from '../../../src/modules/payment/models/gateway.ts'
import {
  paymentIdFromTxnRef,
  vnpayDate,
  vnpayOutcome,
  vnpayPaymentUrl,
  vnpayQuery,
  vnpaySign,
  vnpaySignatureValid,
  vnpayTxnRef,
} from '../../../src/modules/payment/models/vnpay.ts'
import { toMoney } from '../../../src/shared/models/money.ts'

describe('awaitsPayment', () => {
  it.each([
    ['ONLINE', 'UNPAID', true],
    ['ONLINE', 'PAID', false],
    ['COD', 'UNPAID', false],
    ['COD', 'PAID', false],
  ] as const)('BR-18: a %s order that is %s awaits payment: %s', (method, status, expected) => {
    expect(awaitsPayment({ paymentMethod: method, paymentStatus: status })).toBe(expected)
  })
})

describe('VNPay payment URL', () => {
  const merchant = {
    paymentUrl: 'https://pay.test/vpcpay.html',
    tmnCode: 'TEST0001',
    hashSecret: 'S'.repeat(32),
  }
  const request: CheckoutRequest = {
    paymentId: '01968a2b-0000-7000-8000-000000000001',
    orderCode: 'ST-20261223-ABC123',
    amount: toMoney(10_000),
    createdAt: new Date('2026-12-23T17:30:05Z'),
    expiresAt: new Date('2026-12-23T17:45:05Z'),
    returnUrl: 'http://localhost:5173/tai-khoan/don-hang/ST-20261223-ABC123',
    clientIp: null,
  }
  const params = (clientIp: string | null) =>
    new URL(vnpayPaymentUrl({ ...request, clientIp }, merchant)).searchParams

  it('PAY-02: dates are yyyyMMddHHmmss in Vietnam time, crossing midnight', () => {
    expect(vnpayDate(request.createdAt)).toBe('20261224003005')
  })

  it('PAY-02: the amount is in hundredths of a dong and the reference has no dashes', () => {
    expect(params(null).get('vnp_Amount')).toBe('1000000')
    expect(vnpayTxnRef(request.paymentId)).toBe('01968a2b000070008000000000000001')
  })

  it.each([
    [null, '127.0.0.1'],
    ['::1', '127.0.0.1'],
    ['::ffff:203.0.113.7', '203.0.113.7'],
    ['203.0.113.7', '203.0.113.7'],
  ])('PAY-02: client IP %s is sent to VNPay as %s', (ip, expected) => {
    expect(params(ip).get('vnp_IpAddr')).toBe(expected)
  })

  it('PAY-02: the signed query sorts names and encodes spaces as +, like the VNPay sample code', () => {
    expect(vnpayQuery({ b: 'x y', a: 'http://h/p?q=1' })).toBe('a=http%3A%2F%2Fh%2Fp%3Fq%3D1&b=x+y')
  })
})

describe('nextPaymentStatus', () => {
  const clear = null
  const suspected = new Date('2026-12-23T08:00:00Z')

  it.each([
    ['PENDING', clear, 'SUCCEEDED', 'SUCCEEDED'],
    ['PENDING', clear, 'FAILED', 'FAILED'],
    ['PENDING', clear, 'SUSPECT', 'PENDING'],
    ['PENDING', clear, 'EXPIRE', 'EXPIRED'],
    ['PENDING', suspected, 'SUCCEEDED', 'SUCCEEDED'],
    ['PENDING', suspected, 'FAILED', 'FAILED'],
    ['PENDING', suspected, 'SUSPECT', null],
    ['PENDING', suspected, 'EXPIRE', 'EXPIRED'],
    ['EXPIRED', clear, 'SUCCEEDED', 'SUCCEEDED'],
    ['EXPIRED', clear, 'FAILED', null],
    ['EXPIRED', clear, 'SUSPECT', 'EXPIRED'],
    ['EXPIRED', clear, 'EXPIRE', null],
    ['EXPIRED', suspected, 'SUCCEEDED', 'SUCCEEDED'],
    ['EXPIRED', suspected, 'FAILED', 'FAILED'],
    ['EXPIRED', suspected, 'SUSPECT', null],
    ['EXPIRED', suspected, 'EXPIRE', null],
    ['SUCCEEDED', clear, 'SUCCEEDED', null],
    ['SUCCEEDED', suspected, 'FAILED', null],
    ['SUCCEEDED', clear, 'SUSPECT', null],
    ['SUCCEEDED', clear, 'EXPIRE', null],
    ['FAILED', clear, 'SUCCEEDED', null],
    ['FAILED', suspected, 'FAILED', null],
    ['FAILED', clear, 'SUSPECT', null],
    ['FAILED', clear, 'EXPIRE', null],
  ] as const)('FR-PAY-04: %s (suspect %s) on %s becomes %s', (status, suspectAt, event, next) => {
    expect(nextPaymentStatus({ status, suspectAt }, event)).toBe(next)
  })
})

describe('expiredRecheckWindows', () => {
  it('FR-PAY-06: asks every 5 minutes, then 15, then 60, and never after a day', () => {
    const now = new Date('2026-12-23T08:00:00Z')
    const minutes = (date: Date) => (now.getTime() - date.getTime()) / 60_000
    const windows = expiredRecheckWindows(now).map((w) =>
      [w.createdUpTo, w.createdAfter, w.checkedBefore].map(minutes),
    )
    expect(windows).toEqual([
      [0, 30, 5],
      [30, 120, 15],
      [120, 1440, 60],
    ])
    expect(LOOKUP_INTERVAL_MS).toBe(300_000)
  })
})

describe('VNPay IPN', () => {
  it('FR-PAY-02: the signature covers every vnp_ field and ignores letter case', () => {
    const secret = 'K'.repeat(32)
    const params = { vnp_Amount: '1000000', vnp_TxnRef: 'abc' }
    const hash = vnpaySign(vnpayQuery(params), secret)

    expect(vnpaySignatureValid({ ...params, vnp_SecureHash: hash.toUpperCase() }, secret)).toBe(
      true,
    )
    expect(
      vnpaySignatureValid(
        { ...params, vnp_SecureHash: hash, vnp_SecureHashType: 'HmacSHA512' },
        secret,
      ),
    ).toBe(true)
    expect(vnpaySignatureValid({ ...params, vnp_Amount: '1', vnp_SecureHash: hash }, secret)).toBe(
      false,
    )
    expect(vnpaySignatureValid(params, secret)).toBe(false)
  })

  it('FR-PAY-02: vnp_TxnRef turns back into the payment id only when it is 32 hex digits', () => {
    expect(paymentIdFromTxnRef('01968a2b000070008000000000000001')).toBe(
      '01968a2b-0000-7000-8000-000000000001',
    )
    expect(paymentIdFromTxnRef('01968a2b-0000')).toBeNull()
  })

  it.each([
    ['00', '00', 'SUCCEEDED'],
    ['24', '02', 'FAILED'],
    ['00', '01', 'FAILED'],
    ['07', '00', 'SUSPECT'],
    ['00', '04', 'SUSPECT'],
    ['00', '07', 'SUSPECT'],
  ] as const)('FR-PAY-04: response %s with status %s is %s', (response, status, expected) => {
    expect(vnpayOutcome({ vnp_ResponseCode: response, vnp_TransactionStatus: status })).toBe(
      expected,
    )
  })
})

describe('paymentDueAt', () => {
  const createdAt = new Date('2026-12-23T08:00:00Z')
  const online = {
    status: 'PENDING',
    paymentMethod: 'ONLINE',
    paymentStatus: 'UNPAID',
    createdAt,
  } as const

  it('BR-14: an unpaid online order is due PAYMENT_TTL after it was placed', () => {
    expect(paymentDueAt(online, 15 * 60_000)).toEqual(new Date('2026-12-23T08:15:00Z'))
  })

  it.each([
    ['paid', { paymentStatus: 'PAID' }],
    ['cancelled', { status: 'CANCELLED' }],
    ['cash on delivery', { paymentMethod: 'COD' }],
  ] as const)('BR-14: a %s order has no due time', (_, change) => {
    expect(paymentDueAt({ ...online, ...change }, 15 * 60_000)).toBeNull()
  })
})
