import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeColorway, makeProduct, makeSku } from '../../support/factories.ts'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

describe('skus constraints', () => {
  it('BR-03: rejects stock = -1 on insert', async () => {
    await expect(makeSku({ stock: -1 })).rejects.toThrow(/skus_stock_non_negative/)
  })

  it('BR-03: rejects an update that would make stock negative', async () => {
    const sku = await makeSku({ stock: 1 })

    await expect(
      prisma.sku.update({ where: { id: sku.id }, data: { stock: { decrement: 2 } } }),
    ).rejects.toThrow(/skus_stock_non_negative/)
    expect((await prisma.sku.findUniqueOrThrow({ where: { id: sku.id } })).stock).toBe(1)
  })

  it('FR-ADM-02: rejects the same size twice in one colorway', async () => {
    const sku = await makeSku({ size: '42' })

    await expect(makeSku({ colorwayId: sku.colorwayId, size: '42' })).rejects.toThrow()
  })
})

describe('colorways constraints', () => {
  it('BR-01: rejects a price of 0', async () => {
    await expect(makeColorway({ price: 0 })).rejects.toThrow(/colorways_price_positive/)
  })

  it('BR-02: rejects a sale price equal to the price', async () => {
    await expect(makeColorway({ price: 1_000_000, salePrice: 1_000_000 })).rejects.toThrow(
      /colorways_sale_price_valid/,
    )
  })

  it('BR-02: accepts a sale price below the price', async () => {
    const colorway = await makeColorway({ price: 1_000_000, salePrice: 800_000 })

    expect(colorway.salePrice).toBe(800_000)
  })

  it('INF-04: rejects a colorway without any color', async () => {
    await expect(makeColorway({ colors: [] })).rejects.toThrow(/colorways_colors_not_empty/)
  })

  it('FR-ADM-02: rejects a duplicate style code', async () => {
    await makeColorway({ styleCode: 'SR2-001' })

    await expect(makeColorway({ styleCode: 'SR2-001' })).rejects.toThrow()
  })
})

describe('referential integrity', () => {
  it('FR-ADM-01: refuses to delete a product that still has colorways', async () => {
    const product = await makeProduct()
    await makeColorway({ productId: product.id })

    await expect(prisma.product.delete({ where: { id: product.id } })).rejects.toThrow()
  })
})
