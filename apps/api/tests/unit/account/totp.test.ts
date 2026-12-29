import { describe, expect, it } from 'vitest'
import { base32, matchingStep, totpAt } from '../../../src/modules/account/models/totp.ts'

// Vector kiểm thử của RFC 6238 phụ lục B (SHA-1), lấy 6 chữ số cuối
const SECRET = Buffer.from('12345678901234567890')

describe('totp', () => {
  it.each([
    [59, '287082'],
    [1_111_111_109, '081804'],
    [2_000_000_000, '279037'],
  ])('FR-AUTH-16: matches the RFC 6238 vector at %i s', (seconds, code) => {
    expect(totpAt(SECRET, Math.floor(seconds / 30))).toBe(code)
  })

  it('FR-AUTH-16: accepts one step of clock drift, not two', () => {
    const at = (seconds: number) => matchingStep(SECRET, '081804', new Date(seconds * 1000))
    const step = Math.floor(1_111_111_109 / 30)

    expect([at(1_111_111_079), at(1_111_111_109), at(1_111_111_139)]).toEqual([step, step, step])
    expect(at(1_111_111_200)).toBeNull()
  })

  it('FR-AUTH-16: writes the secret the way authenticator apps read it', () => {
    expect(base32(SECRET)).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
  })
})
