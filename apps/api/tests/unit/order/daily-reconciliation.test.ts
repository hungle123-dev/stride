import { describe, expect, it } from 'vitest'
import { comparePayment } from '../../../src/modules/order/models/daily-reconciliation.ts'

const AMOUNT = 500_000
const SEEN = new Date('2026-12-23T08:00:00Z')
const payment = (status: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'EXPIRED', change = {}) => ({
  status,
  suspectAt: null,
  amount: AMOUNT,
  refunded: false,
  ...change,
})
const result = (outcome: 'SUCCEEDED' | 'FAILED' | 'SUSPECT', amount = AMOUNT) =>
  ({ kind: 'result', result: { outcome, amount, transactionNo: null } }) as const

describe('comparePayment', () => {
  it.each([
    ['both paid', payment('SUCCEEDED'), result('SUCCEEDED'), null],
    ['paid with another amount', payment('SUCCEEDED'), result('SUCCEEDED', 1), 'AMOUNT'],
    ['the gateway took money we missed', payment('EXPIRED'), result('SUCCEEDED'), 'STATUS'],
    ['we recorded money it never took', payment('SUCCEEDED'), result('FAILED'), 'STATUS'],
    ['it says unpaid, we say paid', payment('SUCCEEDED'), { kind: 'unpaid' }, 'STATUS'],
    ['both unpaid', payment('EXPIRED'), { kind: 'unpaid' }, null],
    ['both failed, whatever the amount', payment('FAILED'), result('FAILED', 0), null],
    ['suspected and we do not know', payment('EXPIRED'), result('SUSPECT'), 'STATUS'],
    ['suspected and known', payment('EXPIRED', { suspectAt: SEEN }), result('SUSPECT'), null],
    ['refund recorded', payment('SUCCEEDED', { refunded: true }), { kind: 'refunded' }, null],
    ['refund missing', payment('SUCCEEDED'), { kind: 'refunded' }, 'REFUND_NOT_RECORDED'],
    ['an answer nobody can read', payment('SUCCEEDED'), { kind: 'rejected' }, 'UNREADABLE'],
  ] as const)('FR-PAY-08: %s', (_case, row, answer, expected) => {
    expect(comparePayment(row, answer)).toBe(expected)
  })
})
