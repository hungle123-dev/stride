import { createHmac } from 'node:crypto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { expireOverdueOrders } from '../../../src/modules/order/services/payment-expiry.service.ts'
import { reconcilePendingPayments } from '../../../src/modules/order/services/payment-reconciliation.service.ts'
import {
  createGatewayCircuit,
  createVnpayGateway,
  gatewayCircuit,
} from '../../../src/modules/payment/index.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeOrder, makePayment } from '../../support/factories.ts'

const HASH_SECRET = 'DEVONLYHASHSECRETDEVONLYHASHSEC0'
const NOW = new Date('2026-12-23T08:00:00Z')
const sign = (data: string) => createHmac('sha512', HASH_SECRET).update(data).digest('hex')

beforeEach(async () => {
  await resetDatabase()
  // Mạch dùng chung cả tiến trình: lỗi giả của test trước không được làm test sau bị bỏ qua
  gatewayCircuit.record(true, NOW)
})
afterAll(async () => {
  await prisma.$disconnect()
})

/** Đối soát qua adapter VNPay thật, chỉ thay lời gọi HTTP. */
const reconcile = (
  now: Date,
  post: Parameters<typeof createVnpayGateway>[0],
  circuit?: ReturnType<typeof createGatewayCircuit>,
) => reconcilePendingPayments(now, createVnpayGateway(post), circuit)

const stalePayment = () => makePayment({ createdAt: new Date(NOW.getTime() - 6 * 60_000) })

/** Phản hồi `querydr` như VNPay ký: 15 trường theo thứ tự tài liệu, nối bằng `|`. */
function vnpayReply(request: Record<string, string>, amount: number, status: string, extra = {}) {
  const reply: Record<string, string> = {
    vnp_ResponseId: 'resp-1',
    vnp_Command: 'querydr',
    vnp_ResponseCode: '00',
    vnp_Message: 'QueryDR Success',
    vnp_TmnCode: 'DEVONLY0',
    vnp_TxnRef: request['vnp_TxnRef'] ?? '',
    vnp_Amount: String(amount * 100),
    vnp_BankCode: 'NCB',
    vnp_PayDate: '20261223145500',
    vnp_TransactionNo: '14700009',
    vnp_TransactionType: '01',
    vnp_TransactionStatus: status,
    vnp_OrderInfo: request['vnp_OrderInfo'] ?? '',
    vnp_PromotionCode: '',
    vnp_PromotionAmount: '',
    ...extra,
  }
  return { ...reply, vnp_SecureHash: sign(Object.values(reply).join('|')) }
}

describe('reconcilePendingPayments', () => {
  it('FR-PAY-06: asks VNPay about a payment pending over 5 minutes and records the success', async () => {
    const payment = await stalePayment()
    const sent: Record<string, string>[] = []

    const report = await reconcile(NOW, async (body) => {
      sent.push(body)
      return vnpayReply(body, payment.amount, '00')
    })

    expect(report).toEqual({ checked: 1, settled: 1, rejected: 0, unreachable: 0 })
    const [body] = sent
    expect(body).toMatchObject({
      vnp_Command: 'querydr',
      vnp_TxnRef: payment.id.replaceAll('-', ''),
      vnp_TransactionDate: '20261223145400',
      vnp_CreateDate: '20261223150000',
    })
    const signed = ['RequestId', 'Version', 'Command', 'TmnCode', 'TxnRef', 'TransactionDate']
      .concat(['CreateDate', 'IpAddr', 'OrderInfo'])
      .map((name) => body?.[`vnp_${name}`])
    expect(body?.['vnp_SecureHash']).toBe(sign(signed.join('|')))
    const order = await prisma.order.findUniqueOrThrow({ where: { id: payment.orderId } })
    expect(order.paymentStatus).toBe('PAID')
    expect(await prisma.outboxEvent.count({ where: { type: 'PAYMENT_SUCCEEDED' } })).toBe(1)
  })

  it('FR-PAY-06: a failure is recorded; no result yet or not found leaves the payment pending', async () => {
    const failed = await stalePayment()
    const waiting = await stalePayment()
    const unknown = await stalePayment()

    await reconcile(NOW, async (body) => {
      const ref = body['vnp_TxnRef']
      if (ref === failed.id.replaceAll('-', '')) return vnpayReply(body, failed.amount, '02')
      if (ref === waiting.id.replaceAll('-', '')) return vnpayReply(body, waiting.amount, '01')
      return vnpayReply(body, unknown.amount, '', { vnp_ResponseCode: '91' })
    })

    const statusOf = async (id: string) =>
      (await prisma.payment.findUniqueOrThrow({ where: { id } })).status
    expect(await Promise.all([failed, waiting, unknown].map((p) => statusOf(p.id)))).toEqual([
      'FAILED',
      'PENDING',
      'PENDING',
    ])
  })

  it('BR-16: a reply with another amount is counted for someone to look at', async () => {
    const payment = await stalePayment()

    const report = await reconcile(NOW, async (body) =>
      vnpayReply(body, payment.amount + 1000, '00'),
    )

    expect(report).toMatchObject({ settled: 0, rejected: 1 })
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe(
      'PENDING',
    )
  })

  it('BR-15: an unsigned reply, or one about another payment, changes nothing', async () => {
    const payment = await stalePayment()

    const report = await reconcile(NOW, async (body) => ({
      ...vnpayReply(body, payment.amount, '00'),
      vnp_SecureHash: 'f'.repeat(128),
    }))
    const nextRun = new Date(NOW.getTime() + 60_000)
    const other = await reconcile(nextRun, async (body) =>
      vnpayReply({ ...body, vnp_TxnRef: 'khac' }, payment.amount, '00'),
    )

    expect([report.rejected, other.rejected]).toEqual([1, 1])
    expect((await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status).toBe(
      'PENDING',
    )
  })

  it('FR-PAY-06: VNPay unreachable leaves the payment for the next run; fresh payments are not asked', async () => {
    await stalePayment()
    await makePayment({ createdAt: new Date(NOW.getTime() - 4 * 60_000) })

    const report = await reconcile(NOW, () => Promise.reject(new Error('timeout')))

    expect(report).toEqual({ checked: 1, settled: 0, rejected: 0, unreachable: 1 })
    expect(await prisma.payment.count({ where: { status: 'PENDING' } })).toBe(2)
  })

  it('FR-PAY-06: after five failures in a row the rest are not asked, nor marked as asked', async () => {
    for (let n = 0; n < 7; n++) await stalePayment()

    const report = await reconcile(
      NOW,
      () => Promise.reject(new Error('timeout')),
      createGatewayCircuit(),
    )

    expect(report).toMatchObject({ checked: 5, unreachable: 5 })
    expect(await prisma.payment.count({ where: { lastCheckedAt: null } })).toBe(2)
  })
})

describe('two workers reconciling at once', () => {
  it('FR-PAY-06: ask VNPay once per payment', async () => {
    await stalePayment()
    let asked = 0
    const ask = () => {
      asked++
      return Promise.reject(new Error('timeout'))
    }

    const reports = await Promise.all([reconcile(NOW, ask), reconcile(NOW, ask)])

    expect(asked).toBe(1)
    expect(reports.map((report) => report.checked).toSorted()).toEqual([0, 1])
  })
})

const ago = (minutes: number) => new Date(NOW.getTime() - minutes * 60_000)
const refOf = (id: string) => id.replaceAll('-', '')

describe('reconciling expired payments and isolating failures', () => {
  const expired = (createdMinutesAgo: number, checkedMinutesAgo?: number) =>
    makePayment({
      status: 'EXPIRED',
      createdAt: ago(createdMinutesAgo),
      ...(checkedMinutesAgo !== undefined && { lastCheckedAt: ago(checkedMinutesAgo) }),
    })

  it('FR-PAY-06: still finds money taken for a payment that expired when its IPN was lost', async () => {
    const order = await makeOrder({ paymentMethod: 'ONLINE', createdAt: ago(16) })
    const payment = await makePayment({ orderId: order.id, createdAt: ago(16) })
    await expireOverdueOrders(NOW)

    await reconcile(NOW, async (body) => vnpayReply(body, payment.amount, '00'))

    const after = await prisma.order.findUniqueOrThrow({
      where: { id: order.id },
      include: { payments: true },
    })
    expect([after.status, after.paymentStatus]).toEqual(['CANCELLED', 'PAID'])
    expect(after.payments[0]?.status).toBe('SUCCEEDED')
  })

  it('FR-PAY-06: asks about expired payments less often as they age, and stops after 24 hours', async () => {
    const due = [await expired(20, 6), await expired(60, 16), await expired(300, 61)]
    await expired(20, 4)
    await expired(60, 14)
    await expired(300, 59)
    await expired(25 * 60)
    const asked: string[] = []

    await reconcile(NOW, async (body) => {
      asked.push(body['vnp_TxnRef'] ?? '')
      return Promise.reject(new Error('timeout'))
    })

    expect(asked.toSorted()).toEqual(due.map((payment) => refOf(payment.id)).toSorted())
  })

  it('FR-PAY-06: takes turns, so payments that never resolve do not starve the rest', async () => {
    const checkedBefore = await makePayment({ createdAt: ago(30), lastCheckedAt: ago(1) })
    const neverChecked = await makePayment({ createdAt: ago(6) })
    const asked: string[] = []
    const ask = async (body: Record<string, string>) => {
      asked.push(body['vnp_TxnRef'] ?? '')
      return Promise.reject(new Error('timeout'))
    }

    await reconcile(NOW, ask)

    expect(asked).toEqual([refOf(neverChecked.id), refOf(checkedBefore.id)])
    const saved = await prisma.payment.findUniqueOrThrow({ where: { id: neverChecked.id } })
    expect(saved.lastCheckedAt).toEqual(NOW)
  })

  it('FR-PAY-06: one payment that cannot be recorded does not stop the others', async () => {
    const broken = await makePayment({ createdAt: ago(10) })
    const fine = await stalePayment()

    const run = reconcile(NOW, async (body) =>
      body['vnp_TxnRef'] === refOf(broken.id)
        ? // PostgreSQL không nhận ký tự NUL, nên ghi giao dịch này ném lỗi
          vnpayReply(body, broken.amount, '00', { vnp_TransactionNo: '\u0000' })
        : vnpayReply(body, fine.amount, '00'),
    )

    await expect(run).rejects.toThrow()
    const saved = await prisma.payment.findUniqueOrThrow({ where: { id: fine.id } })
    expect(saved.status).toBe('SUCCEEDED')
  })
})
