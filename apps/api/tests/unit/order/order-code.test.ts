import { describe, expect, it } from 'vitest'
import { ORDER_CODE_ALPHABET, orderCode } from '../../../src/modules/order/models/order-code.ts'

const bytes = (...values: number[]) => Uint8Array.from(values)

describe('orderCode', () => {
  it('FR-ORD-06: formats STR-YYMMDD-XXXXXX from the given time and bytes', () => {
    expect(orderCode(new Date('2026-12-22T03:00:00.000Z'), bytes(0, 1, 2, 31, 32, 255))).toBe(
      'STR-261222-234Z2Z',
    )
  })

  it('FR-ORD-06: uses the date in Vietnam, not UTC', () => {
    // 23:30 ngày 22 ở Việt Nam là 16:30 UTC; 00:30 ngày 23 ở Việt Nam là 17:30 UTC ngày 22
    expect(orderCode(new Date('2026-12-22T16:30:00.000Z'), bytes(0, 0, 0, 0, 0, 0))).toMatch(
      /^STR-261222-/,
    )
    expect(orderCode(new Date('2026-12-22T17:30:00.000Z'), bytes(0, 0, 0, 0, 0, 0))).toMatch(
      /^STR-261223-/,
    )
  })

  it('FR-ORD-06: never uses 0, O, 1 or I', () => {
    expect(ORDER_CODE_ALPHABET).toHaveLength(32)
    expect(ORDER_CODE_ALPHABET).not.toMatch(/[0O1I]/)
    const all = orderCode(
      new Date('2026-12-22T03:00:00.000Z'),
      Uint8Array.from({ length: 256 }, (_, i) => i),
    )
    expect(all).toMatch(/^STR-\d{6}-[2-9A-HJ-NP-Z]{6}$/)
  })

  it('FR-ORD-06: rejects too few random bytes', () => {
    expect(() => orderCode(new Date(), bytes(1, 2, 3))).toThrow(RangeError)
  })
})
