import { describe, expect, it } from 'vitest'
import { parseInteger } from './parse-integer.ts'

describe('parseInteger', () => {
  it.each([
    ['500000', 500_000],
    ['500.000', 500_000],
    ['1,200,000', 1_200_000],
    [' 1 000 ', 1000],
    ['0', 0],
  ])('FR-ADM-02: reads "%s" as %d', (text, value) => {
    expect(parseInteger(text)).toBe(value)
  })

  it.each(['', '12.5', '1.00', '-5', '1e3', 'abc'])('FR-ADM-02: refuses "%s"', (text) => {
    expect(parseInteger(text)).toBe(-1)
  })
})
