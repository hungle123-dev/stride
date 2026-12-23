import { describe, expect, it } from 'vitest'
import {
  allowedTransitions,
  canTransition,
  isFinal,
  ORDER_STATUSES,
  requiresReason,
  type Actor,
  type OrderStatus,
} from '../../../src/models/order-status.ts'

/** SRS mục 3.1, chép lại thành danh sách các ô được phép; mọi ô khác phải bị từ chối. */
const ALLOWED: ReadonlyArray<[OrderStatus, OrderStatus, Actor]> = [
  ['PENDING', 'CONFIRMED', 'ADMIN'],
  ['PENDING', 'CANCELLED', 'CUSTOMER'],
  ['PENDING', 'CANCELLED', 'ADMIN'],
  // BR-14: hệ thống huỷ đơn quá hạn thanh toán
  ['PENDING', 'CANCELLED', 'SYSTEM'],
  ['CONFIRMED', 'SHIPPING', 'ADMIN'],
  ['CONFIRMED', 'CANCELLED', 'ADMIN'],
  ['SHIPPING', 'DELIVERED', 'ADMIN'],
]

const ACTORS: Actor[] = ['CUSTOMER', 'ADMIN', 'SYSTEM']
const EVERY_CELL = ORDER_STATUSES.flatMap((from) =>
  ORDER_STATUSES.flatMap((to) => ACTORS.map((actor) => [from, to, actor] as const)),
)

describe('order state machine', () => {
  it('TC-ST-01: covers 5 × 5 cells × 3 actors', () => {
    expect(EVERY_CELL).toHaveLength(75)
  })

  it.each(EVERY_CELL)('TC-ST-01: %s → %s by %s (SRS 3.1)', (from, to, actor) => {
    const allowed = ALLOWED.some(([f, t, a]) => f === from && t === to && a === actor)

    expect(canTransition(from, to, actor)).toBe(allowed)
  })

  it('FR-ADM-06: only cancelling a confirmed order needs a reason', () => {
    expect(requiresReason('CONFIRMED', 'CANCELLED')).toBe(true)
    expect(requiresReason('PENDING', 'CANCELLED')).toBe(false)
  })

  it('FR-ADM-06: treats DELIVERED and CANCELLED as final', () => {
    expect(ORDER_STATUSES.filter(isFinal)).toEqual(['DELIVERED', 'CANCELLED'])
  })
})

describe('allowedTransitions', () => {
  it.each([
    ['PENDING', 'ADMIN', ['CONFIRMED', 'CANCELLED']],
    ['CONFIRMED', 'ADMIN', ['SHIPPING', 'CANCELLED']],
    ['SHIPPING', 'ADMIN', ['DELIVERED']],
    ['DELIVERED', 'ADMIN', []],
    ['PENDING', 'CUSTOMER', ['CANCELLED']],
  ] as const)('FR-ADM-05: %s for %s → %j', (from, actor, expected) => {
    expect(allowedTransitions(from, actor)).toEqual(expected)
  })
})
