import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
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

  it('FR-AUTH-17: needs the TOTP key when staff must use a second step', () => {
    const env = { ...VALID_ENV, STAFF_TWO_FACTOR_REQUIRED: 'true' }
    expect(() => loadConfig(env)).toThrow(/TOTP_ENCRYPTION_KEY/)
    expect(loadConfig({ ...VALID_ENV, STAFF_TWO_FACTOR_REQUIRED: '' })).not.toHaveProperty(
      'STAFF_TWO_FACTOR_REQUIRED',
      true,
    )
    const key = Buffer.alloc(32).toString('base64')
    expect(loadConfig({ ...env, TOTP_ENCRYPTION_KEY: key }).STAFF_TWO_FACTOR_REQUIRED).toBe(true)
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
    const own = {
      VNPAY_TMN_CODE: 'STRIDE01',
      VNPAY_HASH_SECRET: 'Y'.repeat(32),
      WEB_ORIGIN: 'https://stride.example',
    }

    expect(() => loadConfig(env)).toThrow(/VNPAY_TMN_CODE: vẫn là giá trị mẫu/)
    expect(() => loadConfig(env)).toThrow(/VNPAY_HASH_SECRET: vẫn là giá trị mẫu/)
    expect(() => loadConfig({ ...env, ...own })).not.toThrow()
  })

  it('NFR-10: needs the real https web origin in production', () => {
    const env = { ...VALID_ENV, NODE_ENV: 'production' }

    expect(() => loadConfig(env)).toThrow(/WEB_ORIGIN: /)
  })

  it('NFR-10: needs the offsite bucket where production keeps backups', () => {
    const env = { ...VALID_ENV, NODE_ENV: 'production', BACKUP_DIR: '/backups' }

    expect(() => loadConfig(env)).toThrow(/R2_BUCKET_BACKUPS: /)
    expect(() => loadConfig(env)).toThrow(/R2_BACKUP_SECRET_ACCESS_KEY: /)
  })

  it('INF-41: hands every setting to the production containers that read it', () => {
    const read = (file: string) => readFileSync(path.resolve(import.meta.dirname, file), 'utf8')
    const names = [...read('../../../src/config.ts').matchAll(/^ {4}([A-Z0-9_]+):/gm)]
    // Tìm ngược lên: Stryker chạy test trong một bản sao nằm sâu hơn (.stryker-tmp/)
    let root = import.meta.dirname
    while (!existsSync(path.join(root, 'compose.prod.yaml'))) root = path.dirname(root)
    const compose = read(path.join(root, 'compose.prod.yaml'))

    expect(names.length).toBeGreaterThan(30)
    // NODE_ENV đặt sẵn trong image
    const missing = names
      .map((match) => match[1])
      .filter((name) => name !== 'NODE_ENV' && !compose.includes(`${name}:`))
    expect(missing).toEqual([])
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
