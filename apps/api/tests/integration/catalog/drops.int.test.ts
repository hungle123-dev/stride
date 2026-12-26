import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { queueStockAlerts } from '../../../src/modules/favorite/services/stock-alert.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeSku, makeUser } from '../../support/factories.ts'

const app = createApp()
const HOUR = 3_600_000
const at = (hours: number) => new Date(Date.now() + hours * HOUR)

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function signIn(role: 'ADMIN' | 'CUSTOMER') {
  const user = await makeUser({ role })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role }, new Date())}`
  return { user, auth }
}

async function setup() {
  const { auth } = await signIn('ADMIN')
  const sku = await makeSku({ stock: 5 })
  const send = (method: 'post' | 'patch' | 'delete' | 'get', path: string, body?: object) =>
    request(app)[method](`/api/v1/admin/drops${path}`).set('Authorization', auth).send(body)
  const create = (opens: Date, ends: Date) =>
    send('post', '', { colorwayId: sku.colorwayId, opensAt: opens, endsAt: ends })
  return { sku, send, create }
}

describe('drop schedule', () => {
  it('FR-DROP-01: creates a drop with the stock of the colorway and writes the audit log', async () => {
    const { create, send } = await setup()

    const res = await create(at(1), at(3))
    const list = await send('get', '')

    expect(res.status).toBe(201)
    expect(res.body).toMatchObject({ stock: 5, orderCount: 0 })
    expect(list.body.data).toHaveLength(1)
    expect(await prisma.auditLog.count({ where: { action: 'drop.create' } })).toBe(1)
  })

  it('FR-DROP-01: refuses a past opening or two drops of a colorway that overlap', async () => {
    const { create } = await setup()
    await create(at(1), at(3))

    const past = await create(at(-1), at(1))
    const overlap = await create(at(2), at(4))
    const later = await create(at(3), at(4))

    expect(past.body.errors[0].path).toBe('opensAt')
    expect(overlap.body.errors[0].path).toBe('opensAt')
    expect(later.status).toBe(201)
  })

  it('FR-DROP-01: two drops created at once cannot overlap', async () => {
    const { create } = await setup()

    const results = await Promise.all([create(at(1), at(3)), create(at(2), at(4))])

    expect(results.map((res) => res.status).toSorted()).toEqual([201, 400])
  })

  it('FR-DROP-01: after opening only the closing time changes and it cannot be deleted', async () => {
    const { sku, send } = await setup()
    const data = { colorwayId: sku.colorwayId, opensAt: at(-1), endsAt: at(1) }
    const { id } = await prisma.drop.create({ data })

    const moved = await send('patch', `/${id}`, { opensAt: at(2) })
    const closed = await send('patch', `/${id}`, { endsAt: at(0) })
    const removed = await send('delete', `/${id}`)

    expect(moved.body.errors[0].path).toBe('opensAt')
    expect(closed.status).toBe(200)
    expect(removed.body.code).toBe('DROP_STARTED')
  })

  it('FR-DROP-01: deletes a drop that has not opened, and again is still 204', async () => {
    const { create, send } = await setup()
    const { body } = await create(at(1), at(3))

    expect((await send('delete', `/${body.id}`)).status).toBe(204)
    expect((await send('delete', `/${body.id}`)).status).toBe(204)
  })
})

describe('a colorway with a drop', () => {
  it('FR-DROP-02: cannot be bought through the cart until the drop ends', async () => {
    const { sku, create } = await setup()
    const { auth, user } = await signIn('CUSTOMER')
    const put = () =>
      request(app)
        .put(`/api/v1/cart/items/${sku.id}`)
        .set('Authorization', auth)
        .send({ quantity: 1 })
    await put()

    const { body } = await create(at(1), at(3))
    const added = await put()
    const cart = await request(app).get('/api/v1/cart').set('Authorization', auth)
    await prisma.drop.update({
      where: { id: body.id },
      data: { opensAt: at(-3), endsAt: at(-1) },
    })
    const after = await put()

    expect(added.body.code).toBe('DROP_ONLY')
    expect(cart.body).toMatchObject({ canCheckout: false, items: [{ issue: 'DROP_ONLY' }] })
    expect(after.status).toBe(200)
    expect(await prisma.cartItem.count({ where: { cart: { userId: user.id } } })).toBe(1)
  })

  it('FR-DROP-02: sends no back-in-stock email while the drop has not ended', async () => {
    const { sku, create } = await setup()
    const { user } = await signIn('CUSTOMER')
    await prisma.stockAlert.create({ data: { userId: user.id, skuId: sku.id } })
    await create(at(1), at(3))

    expect(await queueStockAlerts(new Date())).toBe(0)
    expect(await queueStockAlerts(at(4))).toBe(1)
  })
})

describe('GET /api/v1/drops', () => {
  it('FR-DROP-04: lists drops not yet ended with server time and no stock numbers', async () => {
    const sku = await makeSku({ stock: 3 })
    const soldOut = await makeSku({
      colorwayId: sku.colorwayId,
      size: '43',
      sizeOrder: 430,
      stock: 0,
    })
    const data = { colorwayId: sku.colorwayId }
    await prisma.drop.create({ data: { ...data, opensAt: at(-5), endsAt: at(-4) } })
    const open = await prisma.drop.create({ data: { ...data, opensAt: at(1), endsAt: at(2) } })

    const res = await request(app).get('/api/v1/drops')

    expect(Date.parse(res.body.now)).not.toBeNaN()
    expect(res.body.data.map((drop: { id: string }) => drop.id)).toEqual([open.id])
    expect(res.body.data[0].sizes).toEqual([
      { skuId: sku.id, size: '42', available: true },
      { skuId: soldOut.id, size: '43', available: false },
    ])
    expect(JSON.stringify(res.body)).not.toContain('"stock"')
  })
})
