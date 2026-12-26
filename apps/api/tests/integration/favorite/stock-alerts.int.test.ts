import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import {
  deliverStockAlerts,
  purgeStockAlerts,
} from '../../../src/modules/favorite/services/stock-alert.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeSku, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function subscribe(skuId: string) {
  const user = await makeUser()
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  return request(app)
    .post('/api/v1/me/stock-alerts')
    .set('Authorization', `Bearer ${token}`)
    .send({ skuId })
}

const restock = (id: string) => prisma.sku.update({ where: { id }, data: { stock: 3 } })

describe('stock alerts', () => {
  it('FR-NTF-05: emails once when the size is back, even with two workers', async () => {
    const sku = await makeSku({ stock: 0 })
    expect((await subscribe(sku.id)).status).toBe(204)
    const send = vi.fn(async () => {})

    expect(await deliverStockAlerts(new Date(), send)).toBe(0)
    await restock(sku.id)
    await Promise.all([deliverStockAlerts(new Date(), send), deliverStockAlerts(new Date(), send)])
    await deliverStockAlerts(new Date(), send)

    expect(send).toHaveBeenCalledTimes(1)
  })

  it('FR-NTF-05: keeps the alert when the email fails', async () => {
    const sku = await makeSku({ stock: 0 })
    await subscribe(sku.id)
    await restock(sku.id)

    const failing = async () => Promise.reject(new Error('smtp down'))
    await expect(deliverStockAlerts(new Date(), failing)).rejects.toThrow()

    expect(await deliverStockAlerts(new Date(), async () => {})).toBe(1)
  })

  it('FR-NTF-05: keeps at most 100 pending alerts per customer', async () => {
    const user = await makeUser()
    const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
    const skus = await Promise.all(Array.from({ length: 101 }, () => makeSku({ stock: 0 })))
    await prisma.stockAlert.createMany({
      data: skus.slice(0, 100).map((sku) => ({ userId: user.id, skuId: sku.id })),
    })
    const send = (skuId: string | undefined) =>
      request(app)
        .post('/api/v1/me/stock-alerts')
        .set('Authorization', `Bearer ${token}`)
        .send({ skuId })

    expect((await send(skus[100]?.id)).body.code).toBe('STOCK_ALERTS_FULL')
    expect((await send(skus[0]?.id)).status).toBe(204)
  })

  it('FR-NTF-05: purges alerts 30 days after their email went out', async () => {
    const sku = await makeSku({ stock: 0 })
    await subscribe(sku.id)
    await subscribe(sku.id)
    const [old] = await prisma.stockAlert.findMany()
    await prisma.stockAlert.updateMany({
      where: { userId: old?.userId ?? '' },
      data: { sentAt: new Date(Date.now() - 31 * 24 * 60 * 60_000) },
    })

    expect(await purgeStockAlerts(new Date())).toBe(1)
    expect(await prisma.stockAlert.count()).toBe(1)
  })

  it('FR-NTF-05: records nothing for a size that is in stock', async () => {
    const sku = await makeSku({ stock: 2 })

    expect((await subscribe(sku.id)).status).toBe(204)

    expect(await prisma.stockAlert.count()).toBe(0)
  })
})
