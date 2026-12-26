import { describe, expect, it } from 'vitest'
import {
  allowedTransitions,
  canTransition,
  ORDER_STATUSES,
  requiresReason,
  type Actor,
  type OrderStatus,
} from '../../../src/modules/order/models/order-status.ts'

/** SRS mục 3.1, chép lại thành danh sách các ô được phép; mọi ô khác phải bị từ chối. */
const ALLOWED: ReadonlyArray<[OrderStatus, OrderStatus, Actor]> = [
  ['PENDING', 'CONFIRMED', 'STAFF'],
  ['PENDING', 'CANCELLED', 'CUSTOMER'],
  ['PENDING', 'CANCELLED', 'STAFF'],
  // BR-14: hệ thống huỷ đơn quá hạn thanh toán
  ['PENDING', 'CANCELLED', 'SYSTEM'],
  ['CONFIRMED', 'SHIPPING', 'STAFF'],
  ['CONFIRMED', 'CANCELLED', 'STAFF'],
  ['SHIPPING', 'DELIVERED', 'STAFF'],
  // Giao thất bại
  ['SHIPPING', 'CANCELLED', 'STAFF'],
]

const ACTORS: Actor[] = ['CUSTOMER', 'STAFF', 'SYSTEM']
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

  it('FR-ADM-06: cancelling needs a reason once staff has confirmed', () => {
    expect(requiresReason('CONFIRMED', 'CANCELLED')).toBe(true)
    expect(requiresReason('SHIPPING', 'CANCELLED')).toBe(true)
    expect(requiresReason('PENDING', 'CANCELLED')).toBe(false)
  })
})

describe('allowedTransitions', () => {
  it.each([
    ['PENDING', 'STAFF', ['CONFIRMED', 'CANCELLED']],
    ['CONFIRMED', 'STAFF', ['SHIPPING', 'CANCELLED']],
    ['SHIPPING', 'STAFF', ['DELIVERED', 'CANCELLED']],
    ['DELIVERED', 'STAFF', []],
    ['PENDING', 'CUSTOMER', ['CANCELLED']],
  ] as const)('FR-ADM-05: %s for %s → %j', (from, actor, expected) => {
    expect(allowedTransitions(from, actor)).toEqual(expected)
  })
})
