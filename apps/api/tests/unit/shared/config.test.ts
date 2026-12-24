import { describe, expect, it } from 'vitest'
import { ConfigError, loadConfig } from '../../../src/config.ts'

const VALID_ENV = {
  DATABASE_URL: 'postgresql://stride:stride@localhost:55432/stride',
  JWT_SECRET: 'x'.repeat(32),
}

describe('loadConfig', () => {
  it('NFR-10: applies documented defaults', () => {
    const config = loadConfig(VALID_ENV)

    expect(config).toMatchObject({
      NODE_ENV: 'development',
      PORT: 3000,
      SHIPPING_FEE_STANDARD: 0,
      SHIPPING_FEE_EXPRESS: 40_000,
      ACCESS_TOKEN_TTL: '15m',
    })
  })

  it('NFR-10: names the missing DATABASE_URL', () => {
    const { DATABASE_URL: _omitted, ...env } = VALID_ENV

    expect(() => loadConfig(env)).toThrow(ConfigError)
    expect(() => loadConfig(env)).toThrow(/DATABASE_URL: bị thiếu/)
  })

  it('INF-21: takes an optional previous JWT key, empty meaning none, never the same as the current one', () => {
    expect(
      loadConfig({ ...VALID_ENV, JWT_SECRET_PREVIOUS: 'p'.repeat(32) }).JWT_SECRET_PREVIOUS,
    ).toBe('p'.repeat(32))
    expect(
      loadConfig({ ...VALID_ENV, JWT_SECRET_PREVIOUS: '' }).JWT_SECRET_PREVIOUS,
    ).toBeUndefined()
    expect(() => loadConfig({ ...VALID_ENV, JWT_SECRET_PREVIOUS: 'short' })).toThrow(
      /JWT_SECRET_PREVIOUS/,
    )
    expect(() => loadConfig({ ...VALID_ENV, JWT_SECRET_PREVIOUS: VALID_ENV.JWT_SECRET })).toThrow(
      /trùng JWT_SECRET/,
    )
  })

  it('NFR-10: rejects a JWT_SECRET shorter than 32 bytes', () => {
    expect(() => loadConfig({ ...VALID_ENV, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/)
  })

  it('NFR-10: rejects the .env.example JWT_SECRET in production', () => {
    const env = {
      ...VALID_ENV,
      NODE_ENV: 'production',
      JWT_SECRET: 'dev-only-secret-change-me-dev-only-secret-change-me',
    }

    expect(() => loadConfig(env)).toThrow(/giá trị mẫu/)
  })

  it('NFR-10: rejects the sample VNPay merchant code and hash secret in production', () => {
    const env = { ...VALID_ENV, NODE_ENV: 'production' }
    const own = { VNPAY_TMN_CODE: 'STRIDE01', VNPAY_HASH_SECRET: 'Y'.repeat(32) }

    expect(() => loadConfig(env)).toThrow(/VNPAY_TMN_CODE: vẫn là giá trị mẫu/)
    expect(() => loadConfig(env)).toThrow(/VNPAY_HASH_SECRET: vẫn là giá trị mẫu/)
    expect(() => loadConfig({ ...env, ...own })).not.toThrow()
  })

  it('NFR-10: a VNPay merchant code is 8 upper-case letters or digits', () => {
    expect(() => loadConfig({ ...VALID_ENV, VNPAY_TMN_CODE: 'stride' })).toThrow(/VNPAY_TMN_CODE/)
  })

  it('NFR-10: reads numbers from strings', () => {
    expect(loadConfig({ ...VALID_ENV, PORT: '8080', SHIPPING_FEE_EXPRESS: '0' })).toMatchObject({
      PORT: 8080,
      SHIPPING_FEE_EXPRESS: 0,
    })
  })

  it('NFR-10: rejects a REDIS_URL that is not redis:// or rediss://', () => {
    expect(() => loadConfig({ ...VALID_ENV, REDIS_URL: 'http://localhost:6379' })).toThrow(
      /REDIS_URL/,
    )
    expect(loadConfig({ ...VALID_ENV, REDIS_URL: 'rediss://cache:6380' }).REDIS_URL).toBe(
      'rediss://cache:6380',
    )
  })
})
