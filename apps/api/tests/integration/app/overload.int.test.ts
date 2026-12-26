import { afterAll, describe, expect, it, vi } from 'vitest'
import { Prisma } from '../../../src/generated/prisma/client.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { runInTransaction } from '../../../src/shared/repositories/transaction.repository.ts'

afterAll(async () => {
  await prisma.$disconnect()
})

describe('overload', () => {
  it('NFR-14: a transaction that cannot start in time answers 503, not 500', async () => {
    const busy = new Prisma.PrismaClientKnownRequestError('Unable to start a transaction', {
      code: 'P2028',
      clientVersion: 'test',
    })
    const spy = vi.spyOn(prisma, '$transaction').mockRejectedValueOnce(busy)

    await expect(runInTransaction(async () => 1)).rejects.toMatchObject({
      code: 'SERVICE_UNAVAILABLE',
      status: 503,
      headers: { 'Retry-After': '5' },
    })
    spy.mockRestore()
  })
})
