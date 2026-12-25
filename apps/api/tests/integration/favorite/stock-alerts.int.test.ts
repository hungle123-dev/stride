import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { deliverStockAlerts } from '../../../src/modules/favorite/services/stock-alert.service.ts'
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

  it('FR-NTF-05: records nothing for a size that is in stock', async () => {
    const sku = await makeSku({ stock: 2 })

    expect((await subscribe(sku.id)).status).toBe(204)

    expect(await prisma.stockAlert.count()).toBe(0)
  })
})
