import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { recordAudit } from '../../../src/modules/audit/index.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { runInTransaction } from '../../../src/shared/repositories/transaction.repository.ts'
import { resetDatabase } from '../../support/database.ts'
import {
  makeColorway,
  makeProduct,
  makePromoCode,
  makeSku,
  makeUser,
} from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function signIn() {
  const user = await makeUser({ role: 'ADMIN', fullName: 'Lê Quản Trị', email: 'qt@stride.local' })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'ADMIN' }, new Date())}`
  const send = (method: 'get' | 'post' | 'patch' | 'put', path: string, body?: object) =>
    request(app)[method](`/api/v1/admin${path}`).set('Authorization', auth).send(body)
  const logs = async (query = '') => (await send('get', `/audit-logs${query}`)).body.data
  return { user, send, logs }
}

describe('audit log', () => {
  it('FR-ADM-13: records who changed a price, with the old and new value', async () => {
    const { send, logs } = await signIn()
    const colorway = await makeColorway({ price: 500_000, styleCode: 'STD-001' })

    await send('patch', `/colorways/${colorway.id}`, { version: 0, price: 600_000 })

    expect(await logs()).toMatchObject([
      {
        action: 'colorway.update',
        targetId: colorway.id,
        targetLabel: 'STD-001',
        before: { price: 500_000 },
        after: { price: 600_000 },
        actor: { fullName: 'Lê Quản Trị', email: 'qt@stride.local' },
      },
    ])
  })

  it('FR-ADM-13: covers products, sizes, stock and promo codes, filtered by kind and person', async () => {
    const { send, logs } = await signIn()
    const sku = await makeSku({ stock: 1 })
    const promo = await makePromoCode({ percent: 10 })
    const colorway = await makeColorway()

    await send('put', `/skus/${sku.id}/stock`, { stock: 5, version: 0 })
    await send('patch', `/promo-codes/${promo.id}`, { version: 0, percent: 20 })
    await send('post', `/colorways/${colorway.id}/skus`, { size: '43' })

    expect((await logs()).map((log: { action: string }) => log.action)).toEqual([
      'sku.create',
      'promo.update',
      'sku.stock',
    ])
    expect(await logs('?target=promo')).toMatchObject([
      { before: { percent: 10 }, after: { percent: 20 } },
    ])
    expect(await logs('?actor=quản')).toHaveLength(3)
    expect(await logs('?actor=le%20quan')).toHaveLength(3)
    expect(await logs('?actor=%25')).toEqual([])
    expect(await logs('?actor=khong-co')).toEqual([])
  })

  it('FR-ADM-13: a rejected or rolled back change leaves no entry', async () => {
    const { user, send, logs } = await signIn()
    const sku = await makeSku({ stock: 1 })
    await send('put', `/skus/${sku.id}/stock`, { stock: 5, version: 9 })
    const entry = { actorId: user.id, targetId: sku.id, targetLabel: 'x' }

    const work = runInTransaction(async (tx) => {
      await recordAudit({ ...entry, action: 'sku.stock' }, tx)
      throw new Error('rollback')
    })

    await expect(work).rejects.toThrow('rollback')
    expect(await logs()).toEqual([])
  })

  it('FR-ADM-13: entries can be neither changed nor deleted', async () => {
    const { user } = await signIn()
    const entry = { actorId: user.id, targetId: user.id, targetLabel: 'x' }
    await runInTransaction((tx) => recordAudit({ ...entry, action: 'sku.stock' }, tx))

    await expect(prisma.auditLog.updateMany({ data: { targetLabel: 'y' } })).rejects.toThrow()
    await expect(prisma.auditLog.deleteMany()).rejects.toThrow()
  })
  it('FR-ADM-13: finds entries by the name or code of what changed, accents or not', async () => {
    const { send, logs } = await signIn()
    const shoe = await makeColorway({ price: 500_000, styleCode: 'STD-001' })
    const product = await makeProduct({ name: 'Giày Đỏ' })
    await send('patch', `/colorways/${shoe.id}`, { version: 0, price: 600_000 })
    await send('patch', `/products/${product.id}`, { version: 0, name: 'Giày Xanh' })

    const labels = async (q: string) =>
      (await logs(`?q=${encodeURIComponent(q)}`)).map(
        (log: { targetLabel: string }) => log.targetLabel,
      )

    expect(await labels('std-0')).toEqual(['STD-001'])
    // Nhật ký giữ tên lúc bị đổi
    expect(await labels('giay d')).toEqual(['Giày Đỏ'])
    expect(await labels('khong co')).toEqual([])
  })
})
