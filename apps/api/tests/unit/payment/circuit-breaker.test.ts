import { describe, expect, it } from 'vitest'
import {
  afterCall,
  CIRCUIT_COOLDOWN_MS,
  CLOSED_CIRCUIT,
  isCircuitOpen,
} from '../../../src/modules/payment/models/circuit-breaker.ts'

const NOW = new Date('2026-12-26T10:00:00Z')
const later = new Date(NOW.getTime() + CIRCUIT_COOLDOWN_MS)

const fail = (times: number) =>
  Array.from({ length: times }).reduce<typeof CLOSED_CIRCUIT>(
    (circuit) => afterCall(circuit, false, NOW),
    CLOSED_CIRCUIT,
  )

describe('VNPay circuit breaker', () => {
  it('FR-PAY-06: opens after five failures in a row and rests for five minutes', () => {
    expect(isCircuitOpen(fail(4), NOW)).toBe(false)
    expect(isCircuitOpen(fail(5), NOW)).toBe(true)
    expect(isCircuitOpen(fail(5), later)).toBe(false)
  })

  it('FR-PAY-06: after the rest one failure opens it again and one success closes it', () => {
    expect(isCircuitOpen(afterCall(fail(5), false, later), later)).toBe(true)
    expect(afterCall(fail(5), true, later)).toEqual(CLOSED_CIRCUIT)
  })
})
