import { createHmac } from 'node:crypto'
import request from 'supertest'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makePayment } from '../../support/factories.ts'

const app = createApp()
const HASH_SECRET = 'DEVONLYHASHSECRETDEVONLYHASHSEC0'
const ROUNDS = 20
const DUPLICATES = 10

beforeAll(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

function sendIpn(payment: { id: string; amount: number }, responseCode: string) {
  const params = {
    vnp_Amount: String(payment.amount * 100),
    vnp_ResponseCode: responseCode,
    vnp_TmnCode: 'DEVONLY0',
    vnp_TransactionNo: '14700001',
    vnp_TransactionStatus: responseCode === '00' ? '00' : '02',
    vnp_TxnRef: payment.id.replaceAll('-', ''),
  }
  const query = new URLSearchParams(Object.entries(params).toSorted()).toString()
  const hash = createHmac('sha512', HASH_SECRET).update(query).digest('hex')
  return request(app).get(`/api/v1/payments/vnpay/ipn?${query}&vnp_SecureHash=${hash}`)
}

/** Một vòng: 10 IPN thành công giống hệt nhau cùng lúc, rồi một IPN thất bại tới trễ. */
async function round() {
  const payment = await makePayment()
  const replies = await Promise.all(
    Array.from({ length: DUPLICATES }, () => sendIpn(payment, '00')),
  )
  const late = await sendIpn(payment, '24')
  const [row, order, events] = await Promise.all([
    prisma.payment.findUniqueOrThrow({ where: { id: payment.id } }),
    prisma.order.findUniqueOrThrow({ where: { id: payment.orderId } }),
    prisma.outboxEvent.count({ where: { orderId: payment.orderId, type: 'PAYMENT_SUCCEEDED' } }),
  ])
  return {
    codes: replies.map((reply) => reply.body.RspCode).toSorted(),
    late: late.body.RspCode,
    state: [row.status, order.paymentStatus],
    events,
  }
}

describe('VNPay IPN under duplicates and reordering', () => {
  it(`NFR-12: ${DUPLICATES} parallel duplicates then a late failure, ${ROUNDS} rounds, never wrong`, async () => {
    for (let i = 0; i < ROUNDS; i++) {
      expect(await round()).toEqual({
        codes: ['00', ...Array<string>(DUPLICATES - 1).fill('02')],
        late: '02',
        state: ['SUCCEEDED', 'PAID'],
        // Một sự kiện là một email: jobId là id sự kiện (ADR-0011)
        events: 1,
      })
    }
  }, 60_000)
})
