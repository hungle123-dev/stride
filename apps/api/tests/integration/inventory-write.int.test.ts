import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setStock } from '../../src/services/inventory.service.ts'
import { prisma } from '../../src/utils/prisma.ts'
import { resetDatabase } from '../support/database.ts'
import { makeSku } from '../support/factories.ts'

// Chen một đơn vào đúng khe giữa lần ghi và lần đọc lại (nếu còn khe đó)
vi.mock('../../src/repositories/sku.repository.ts', async (original) => {
  const real = await original<typeof import('../../src/repositories/sku.repository.ts')>()
  return {
    ...real,
    findSkuStock: async (id: string) => {
      await real.decrementStock(id, 1)
      return real.findSkuStock(id)
    },
  }
})

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('setStock', () => {
  it('FR-ADM-03: answers with what it wrote, not with a later change by someone else', async () => {
    const sku = await makeSku({ stock: 2 })

    const result = await setStock(sku.id, { stock: 10, version: 0 })

    expect(result).toEqual({ id: sku.id, size: '42', stock: 10, version: 1 })
  })
})
