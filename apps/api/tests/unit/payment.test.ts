import { describe, expect, it } from 'vitest'
import { awaitsPayment } from '../../src/models/payment.ts'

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
