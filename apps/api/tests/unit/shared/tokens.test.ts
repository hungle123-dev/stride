import { SignJWT } from 'jose'
import { describe, expect, it } from 'vitest'
import {
  hashToken,
  InvalidTokenError,
  makeKeyring,
  newRefreshToken,
  signAccessToken,
  verifyAccessToken,
} from '../../../src/shared/infra/tokens.ts'
import { durationToMs } from '../../../src/shared/models/duration.ts'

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

describe('JWT key rotation', () => {
  const OLD = 'o'.repeat(32)
  const NEW = 'n'.repeat(32)

  it('INF-21: a token signed with the old key still works while both keys are set', async () => {
    const token = await signAccessToken(claims, now, makeKeyring(OLD))

    expect(await verifyAccessToken(token, now, makeKeyring(NEW, OLD))).toEqual(claims)
  })

  it('INF-21: signs with the new key and names it in kid; dropping the old key ends old tokens', async () => {
    const rotating = makeKeyring(NEW, OLD)
    const fresh = await signAccessToken(claims, now, rotating)
    const old = await signAccessToken(claims, now, makeKeyring(OLD))

    expect(JSON.parse(Buffer.from(fresh.split('.')[0]!, 'base64url').toString())).toEqual({
      alg: 'HS256',
      kid: rotating.currentKid,
    })
    expect(await verifyAccessToken(fresh, now, makeKeyring(NEW))).toEqual(claims)
    await expect(verifyAccessToken(old, now, makeKeyring(NEW))).rejects.toThrow(InvalidTokenError)
  })

  it('INF-21: a token from before kid existed is checked with the current key', async () => {
    const legacy = await new SignJWT({ role: claims.role })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(claims.userId)
      .setExpirationTime(Math.floor(now.getTime() / 1000) + 60)
      .sign(new TextEncoder().encode(NEW))

    expect(await verifyAccessToken(legacy, now, makeKeyring(NEW, OLD))).toEqual(claims)
    await expect(verifyAccessToken(legacy, now, makeKeyring(OLD, NEW))).rejects.toThrow(
      InvalidTokenError,
    )
  })

  it('INF-21: the kid does not reveal the key and differs between keys', () => {
    const { currentKid } = makeKeyring(NEW)

    expect(currentKid).toMatch(/^[0-9a-f]{8}$/)
    expect(NEW).not.toContain(currentKid)
    expect(makeKeyring(OLD).currentKid).not.toBe(currentKid)
  })
})
