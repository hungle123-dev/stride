import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { setStock } from '../../../src/modules/catalog/services/inventory.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeSku, makeUser } from '../../support/factories.ts'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('setStock', () => {
  it('FR-ADM-03: two writes with the same version, one wins and only that one is logged', async () => {
    const sku = await makeSku({ stock: 2 })
    const { id: actorId } = await makeUser({ role: 'WAREHOUSE' })

    const results = await Promise.allSettled(
      [10, 20].map((stock) => setStock(sku.id, { stock, version: 0 }, actorId)),
    )

    const winners = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
    expect(winners).toHaveLength(1)
    const logs = await prisma.auditLog.findMany()
    expect(logs).toMatchObject([{ before: { stock: 2 }, after: { stock: winners[0]?.stock } }])
  })
})
