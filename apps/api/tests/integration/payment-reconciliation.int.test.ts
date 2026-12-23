import { createHmac } from 'node:crypto'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { reconcilePendingPayments } from '../../src/services/payment-reconciliation.service.ts'
import { prisma } from '../../src/utils/prisma.ts'
import { resetDatabase } from '../support/database.ts'
import { makePayment } from '../support/factories.ts'

const HASH_SECRET = 'DEVONLYHASHSECRETDEVONLYHASHSEC0'
const NOW = new Date('2026-12-23T08:00:00Z')
const sign = (data: string) => createHmac('sha512', HASH_SECRET).update(data).digest('hex')

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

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

    const report = await reconcilePendingPayments(NOW, async (body) => {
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

    await reconcilePendingPayments(NOW, async (body) => {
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

  it('BR-15: an unsigned reply, or one about another payment, changes nothing', async () => {
    const payment = await stalePayment()

    const report = await reconcilePendingPayments(NOW, async (body) => ({
      ...vnpayReply(body, payment.amount, '00'),
      vnp_SecureHash: 'f'.repeat(128),
    }))
    const other = await reconcilePendingPayments(NOW, async (body) =>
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

    const report = await reconcilePendingPayments(NOW, () => Promise.reject(new Error('timeout')))

    expect(report).toEqual({ checked: 1, settled: 0, rejected: 0, unreachable: 1 })
    expect(await prisma.payment.count({ where: { status: 'PENDING' } })).toBe(2)
  })
})
