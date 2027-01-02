import { describe, expect, it } from 'vitest'
import { refundableIds } from '../../../src/modules/order/models/refund.ts'

const held = (id: string) => ({ id, refundedAt: null })
const refunded = (id: string) => ({ id, refundedAt: new Date('2026-12-23T08:00:00Z') })

describe('refundableIds', () => {
  it.each([
    ['a cancelled order owes its only charge', 'CANCELLED', [held('a')], ['a']],
    ['a cancelled order owes every charge', 'CANCELLED', [held('a'), held('b')], ['a', 'b']],
    ['a refunded charge is not owed again', 'CANCELLED', [refunded('a'), held('b')], ['b']],
    ['a live order keeps one charge', 'CONFIRMED', [held('a')], []],
    ['a live order charged twice may refund either', 'PENDING', [held('a'), held('b')], ['a', 'b']],
    ['one of two already refunded settles it', 'DELIVERED', [refunded('a'), held('b')], []],
    ['no charge, nothing owed', 'CANCELLED', [], []],
  ] as const)('BR-17, BR-27: %s', (_case, status, charges, expected) => {
    expect([...refundableIds(status, [...charges])]).toEqual(expected)
  })
})
