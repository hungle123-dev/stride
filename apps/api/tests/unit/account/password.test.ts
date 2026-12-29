import { availableParallelism } from 'node:os'
import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from '../../../src/modules/account/infra/password.ts'

describe('password hashing', () => {
  it('NFR-04: hashes with argon2id and the OWASP parameters', async () => {
    const hashed = await hashPassword('Mat-khau-dai-123')

    expect(hashed).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/)
    expect(hashed).not.toContain('Mat-khau-dai-123')
  })

  it('NFR-04: uses a new salt every time', async () => {
    expect(await hashPassword('same')).not.toBe(await hashPassword('same'))
  })

  it('NFR-04: verifies the right password only', async () => {
    const hashed = await hashPassword('dung-roi')

    expect(await verifyPassword(hashed, 'dung-roi')).toBe(true)
    expect(await verifyPassword(hashed, 'sai-roi')).toBe(false)
    expect(await verifyPassword('khong-phai-chuoi-bam', 'dung-roi')).toBe(false)
  })

  it('NFR-04: turns away a burst it cannot hash in time instead of queueing it all', async () => {
    const burst = Array.from({ length: availableParallelism() + 40 }, () =>
      hashPassword('dung-roi'),
    )

    const rejected = (await Promise.allSettled(burst)).filter((r) => r.status === 'rejected')

    expect(rejected.length).toBeGreaterThan(0)
    expect(rejected[0]).toMatchObject({ reason: { code: 'SERVICE_UNAVAILABLE' } })
  })
})
