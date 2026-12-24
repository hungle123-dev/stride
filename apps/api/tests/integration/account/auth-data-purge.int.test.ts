import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { purgeAuthData } from '../../../src/modules/account/services/purge.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'

const NOW = new Date('2026-12-25T08:00:00Z')
const minutes = (count: number) => new Date(NOW.getTime() + count * 60_000)

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('purgeAuthData', () => {
  it('INF-34: deletes expired tokens but keeps revoked ones that could still be replayed', async () => {
    const user = await makeUser()
    const token = (tokenHash: string, expiresAt: Date, revokedAt: Date | null = null) => ({
      userId: user.id,
      familyId: user.id,
      tokenHash,
      expiresAt,
      revokedAt,
    })
    await prisma.refreshToken.createMany({
      data: [
        token('expired', minutes(-1)),
        token('live', minutes(1)),
        token('revoked', minutes(1), minutes(-5)),
      ],
    })

    await purgeAuthData(NOW)

    const left = await prisma.refreshToken.findMany({ orderBy: { tokenHash: 'asc' } })
    expect(left.map((row) => row.tokenHash)).toEqual(['live', 'revoked'])
  })

  it('INF-34: deletes login counters only once their 15-minute window has passed', async () => {
    await prisma.rateLimit.createMany({
      data: [
        { key: 'old', windowStart: minutes(-16), hits: 5 },
        { key: 'current', windowStart: minutes(-14), hits: 5 },
      ],
    })

    await purgeAuthData(NOW)

    expect((await prisma.rateLimit.findMany()).map((row) => row.key)).toEqual(['current'])
  })
})
