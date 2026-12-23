import { SignJWT } from 'jose'
import { describe, expect, it } from 'vitest'
import { durationToMs } from '../../src/models/duration.ts'
import {
  hashToken,
  InvalidTokenError,
  newRefreshToken,
  signAccessToken,
  verifyAccessToken,
} from '../../src/utils/tokens.ts'

const now = new Date('2026-12-22T00:00:00.000Z')
const claims = { userId: '0190f0e0-0000-7000-8000-000000000001', role: 'CUSTOMER' as const }

describe('access token', () => {
  it('FR-AUTH-02: round-trips the user id and role', async () => {
    const token = await signAccessToken(claims, now)

    expect(await verifyAccessToken(token, now)).toEqual(claims)
  })

  it('FR-AUTH-02: expires after 15 minutes', async () => {
    const token = await signAccessToken(claims, now)
    const later = (ms: number) => new Date(now.getTime() + ms)

    expect(await verifyAccessToken(token, later(14 * 60_000))).toEqual(claims)
    await expect(verifyAccessToken(token, later(16 * 60_000))).rejects.toThrow(InvalidTokenError)
  })

  it('FR-AUTH-02: rejects a tampered token, a token signed with another key and alg none', async () => {
    const token = await signAccessToken(claims, now)
    const [header, , signature] = token.split('.')
    const forgedPayload = Buffer.from(
      JSON.stringify({ sub: claims.userId, role: 'ADMIN' }),
    ).toString('base64url')
    const otherKey = await new SignJWT({ role: 'ADMIN' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(claims.userId)
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode('x'.repeat(32)))
    const none = `${Buffer.from('{"alg":"none"}').toString('base64url')}.${forgedPayload}.`

    await expect(verifyAccessToken(`${header}.${forgedPayload}.${signature}`, now)).rejects.toThrow(
      InvalidTokenError,
    )
    await expect(verifyAccessToken(otherKey, now)).rejects.toThrow(InvalidTokenError)
    await expect(verifyAccessToken(none, now)).rejects.toThrow(InvalidTokenError)
    await expect(verifyAccessToken('not-a-jwt', now)).rejects.toThrow(InvalidTokenError)
  })
})

describe('refresh token', () => {
  it('FR-AUTH-04: is 256 random bits and stored only as SHA-256', () => {
    const token = newRefreshToken()

    expect(Buffer.from(token, 'base64url')).toHaveLength(32)
    expect(newRefreshToken()).not.toBe(token)
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/)
    expect(hashToken(token)).toBe(hashToken(token))
  })
})

describe('durationToMs', () => {
  it('FR-AUTH-02: converts s, m, h, d', () => {
    expect([
      durationToMs('30s'),
      durationToMs('15m'),
      durationToMs('2h'),
      durationToMs('7d'),
    ]).toEqual([30_000, 900_000, 7_200_000, 604_800_000])
    expect(() => durationToMs('15 minutes')).toThrow(RangeError)
  })
})
