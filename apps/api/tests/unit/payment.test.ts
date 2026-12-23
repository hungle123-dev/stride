import { describe, expect, it } from 'vitest'
import { toMoney } from '../../src/models/money.ts'
import {
  awaitsPayment,
  vnpayDate,
  vnpayPaymentUrl,
  vnpayQuery,
  vnpayTxnRef,
  type PaymentRequest,
} from '../../src/models/payment.ts'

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
  const request: PaymentRequest = {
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
