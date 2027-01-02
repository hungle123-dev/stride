import { createHmac, randomUUID } from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { hasSuspectPayment } from '../../../src/modules/order/repositories/payment.repository.ts'
import { expireOverdueOrders } from '../../../src/modules/order/services/payment-expiry.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { ownerPrisma, resetDatabase } from '../../support/database.ts'
import { makeOrder, makePayment } from '../../support/factories.ts'
import { fakeGateway } from '../../support/gateway.ts'

const app = createApp()
// Giá trị mặc định của config.ts ở môi trường test
const HASH_SECRET = 'DEVONLYHASHSECRETDEVONLYHASHSEC0'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

type Payment = { id: string; amount: number }

/** Tham số IPN như VNPay gửi khi khách trả xong một giao dịch. */
function ipnParams(payment: Payment, overrides: Record<string, string> = {}) {
  return {
    vnp_Amount: String(payment.amount * 100),
    vnp_BankCode: 'NCB',
    vnp_OrderInfo: 'Thanh toan don STR-261223-ABCDEF',
    vnp_PayDate: '20261223153000',
    vnp_ResponseCode: '00',
    vnp_TmnCode: 'DEVONLY0',
    vnp_TransactionNo: '14700001',
    vnp_TransactionStatus: '00',
    vnp_TxnRef: payment.id.replaceAll('-', ''),
    ...overrides,
  }
}

/** Ký như VNPay (query xếp theo tên, HMAC-SHA512) rồi gửi; `tamper` sửa query sau khi ký. */
function sendIpn(params: Record<string, string>, tamper = (query: string) => query) {
  const query = new URLSearchParams(Object.entries(params).toSorted()).toString()
  const hash = createHmac('sha512', HASH_SECRET).update(query).digest('hex')
  return request(app).get(`/api/v1/payments/vnpay/ipn?${tamper(query)}&vnp_SecureHash=${hash}`)
}

async function stateOf(payment: { id: string; orderId: string }) {
  const row = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })
  const order = await prisma.order.findUniqueOrThrow({ where: { id: payment.orderId } })
  return { payment: row.status, order: order.status, paid: order.paymentStatus }
}

const UNCHANGED = { payment: 'PENDING', order: 'PENDING', paid: 'UNPAID' }

describe('GET /api/v1/payments/vnpay/ipn', () => {
  it('FR-PAY-02: an unexpected error answers 99 so the gateway sends the IPN again', async () => {
    const payment = await makePayment()
    await ownerPrisma.$executeRaw`
      CREATE FUNCTION fail_ipn() RETURNS trigger LANGUAGE plpgsql AS 'BEGIN RAISE EXCEPTION ''boom''; END'`
    await ownerPrisma.$executeRaw`
      CREATE TRIGGER fail_ipn BEFORE UPDATE ON payments FOR EACH ROW EXECUTE FUNCTION fail_ipn()`
    try {
      const res = await sendIpn(ipnParams(payment))

      expect([res.status, res.body.RspCode]).toEqual([200, '99'])
      expect(await stateOf(payment)).toEqual(UNCHANGED)
    } finally {
      await ownerPrisma.$executeRaw`DROP FUNCTION fail_ipn CASCADE`
    }
  })

  it('FR-PAY-04: a successful payment marks the transaction SUCCEEDED and the order PAID', async () => {
    const payment = await makePayment()

    const res = await sendIpn(ipnParams(payment))

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ RspCode: '00', Message: 'Confirm Success' })
    expect(await stateOf(payment)).toEqual({ payment: 'SUCCEEDED', order: 'PENDING', paid: 'PAID' })
    const row = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })
    expect(row.gatewayTransactionNo).toBe('14700001')
    // FR-NTF-02: email "thanh toán thành công" đi qua outbox như mọi email của đơn
    expect(await prisma.outboxEvent.findMany({ select: { type: true, orderId: true } })).toEqual([
      { type: 'PAYMENT_SUCCEEDED', orderId: payment.orderId },
    ])
  })

  it('FR-PAY-05: once an older payment succeeds, the newer pending one expires', async () => {
    const order = await makeOrder({ paymentMethod: 'ONLINE' })
    const old = await makePayment({ orderId: order.id, status: 'EXPIRED' })
    const fresh = await makePayment({ orderId: order.id })

    expect((await sendIpn(ipnParams(old))).body.RspCode).toBe('00')

    const statuses = await prisma.payment.findMany({ where: { orderId: order.id } })
    expect(Object.fromEntries(statuses.map((row) => [row.id, row.status]))).toEqual({
      [old.id]: 'SUCCEEDED',
      [fresh.id]: 'EXPIRED',
    })
  })

  it('FR-PAY-02: a tampered or unsigned IPN is 97 and changes nothing', async () => {
    const payment = await makePayment()
    const params = ipnParams(payment, { vnp_ResponseCode: '24', vnp_TransactionStatus: '02' })

    const tampered = await sendIpn(params, (query) =>
      query.replace('vnp_ResponseCode=24', 'vnp_ResponseCode=00').replace('Status=02', 'Status=00'),
    )
    const unsigned = await request(app).get('/api/v1/payments/vnpay/ipn').query(ipnParams(payment))

    expect([tampered.status, tampered.body.RspCode]).toEqual([200, '97'])
    expect([unsigned.status, unsigned.body.RspCode]).toEqual([200, '97'])
    expect(await stateOf(payment)).toEqual(UNCHANGED)
  })

  it('FR-PAY-02: an unknown or malformed vnp_TxnRef is 01', async () => {
    const unknown = { id: randomUUID(), amount: 100_000 }

    expect((await sendIpn(ipnParams(unknown))).body.RspCode).toBe('01')
    expect((await sendIpn(ipnParams(unknown, { vnp_TxnRef: 'STR-1' }))).body.RspCode).toBe('01')
  })

  it('BR-16: an amount other than the transaction is 04 and not recorded', async () => {
    const payment = await makePayment()

    const res = await sendIpn(ipnParams({ ...payment, amount: payment.amount - 1 }))

    expect(res.body).toEqual({ RspCode: '04', Message: 'Invalid amount' })
    expect(await stateOf(payment)).toEqual(UNCHANGED)
  })

  it('FR-PAY-03: the same IPN again is 02 and changes nothing', async () => {
    const payment = await makePayment()
    await sendIpn(ipnParams(payment))

    const again = await sendIpn(ipnParams(payment, { vnp_TransactionNo: '14700002' }))

    expect(again.body).toEqual({ RspCode: '02', Message: 'Order already confirmed' })
    const row = await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })
    expect(row.gatewayTransactionNo).toBe('14700001')
  })

  it('FR-PAY-04: a failed payment is FAILED and the order stays unpaid', async () => {
    const payment = await makePayment()

    const res = await sendIpn(ipnParams(payment, { vnp_ResponseCode: '24' }))

    expect(res.body.RspCode).toBe('00')
    expect(await stateOf(payment)).toEqual({ ...UNCHANGED, payment: 'FAILED' })
    const { code, userId } = await prisma.order.findUniqueOrThrow({
      where: { id: payment.orderId },
    })
    const token = await signAccessToken({ userId, role: 'CUSTOMER' }, new Date())
    const order = await request(app)
      .get(`/api/v1/orders/${code}`)
      .set('Authorization', `Bearer ${token}`)
    expect(order.body.lastPaymentFailed).toBe(true)
  })

  it.each([
    ['SUCCEEDED', '24'],
    ['FAILED', '00'],
  ] as const)(
    'FR-PAY-04: a %s transaction ignores a later IPN with code %s',
    async (status, code) => {
      const payment = await makePayment({ status })

      const res = await sendIpn(ipnParams(payment, { vnp_ResponseCode: code }))

      expect(res.body.RspCode).toBe('02')
      expect((await stateOf(payment)).payment).toBe(status)
    },
  )

  it('BR-17: money arriving after cancellation marks the order PAID, still CANCELLED', async () => {
    const order = await makeOrder({
      paymentMethod: 'ONLINE',
      status: 'CANCELLED',
      cancelledAt: new Date(),
    })
    const payment = await makePayment({ orderId: order.id, status: 'EXPIRED' })

    const late = await sendIpn(ipnParams(payment))

    expect(late.body.RspCode).toBe('00')
    expect(await stateOf(payment)).toEqual({
      payment: 'SUCCEEDED',
      order: 'CANCELLED',
      paid: 'PAID',
    })
  })

  it('FR-PAY-04: an expired transaction ignores a failure', async () => {
    const payment = await makePayment({ status: 'EXPIRED' })

    const res = await sendIpn(ipnParams(payment, { vnp_ResponseCode: '24' }))

    expect(res.body.RspCode).toBe('02')
    expect((await stateOf(payment)).payment).toBe('EXPIRED')
  })

  it('FR-PAY-02: a signed query without the result fields is 99 and changes nothing', async () => {
    const payment = await makePayment()
    // Chính là query của link thanh toán: chữ ký đúng, số tiền đúng, không có kết quả
    const { vnp_ResponseCode: _c, vnp_TransactionStatus: _s, ...linkQuery } = ipnParams(payment)

    expect((await sendIpn(linkQuery)).body.RspCode).toBe('99')

    expect(await stateOf(payment)).toEqual(UNCHANGED)
    expect((await sendIpn(ipnParams(payment))).body.RspCode).toBe('00')
  })

  it('FR-PAY-04: a suspected charge (07) stays pending, blocks retry and expiry', async () => {
    const payment = await makePayment()

    const res = await sendIpn(
      ipnParams(payment, { vnp_ResponseCode: '07', vnp_TransactionStatus: '07' }),
    )

    expect(res.body.RspCode).toBe('00')
    expect(await stateOf(payment)).toEqual(UNCHANGED)
    expect(await hasSuspectPayment(payment.orderId)).toBe(true)
    expect(await expireOverdueOrders(new Date(Date.now() + 24 * 60 * 60_000), fakeGateway())).toBe(
      0,
    )
    // Đơn được giữ lại, nên khách không được thấy hạn trả hay câu "sẽ được huỷ"
    const order = await prisma.order.findUniqueOrThrow({ where: { id: payment.orderId } })
    const token = await signAccessToken({ userId: order.userId, role: 'CUSTOMER' }, new Date())
    const detail = await request(app)
      .get(`/api/v1/orders/${order.code}`)
      .set('Authorization', `Bearer ${token}`)
    expect(detail.body).toMatchObject({ paymentUnderReview: true, paymentDueAt: null })
    const list = await request(app).get('/api/v1/orders').set('Authorization', `Bearer ${token}`)
    expect(list.body.data[0]).toMatchObject({ code: order.code, paymentDueAt: null })
    expect((await sendIpn(ipnParams(payment))).body.RspCode).toBe('00')
    expect(await hasSuspectPayment(payment.orderId)).toBe(false)
  })
})
