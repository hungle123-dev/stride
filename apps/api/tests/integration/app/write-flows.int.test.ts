import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { hashPassword } from '../../../src/modules/account/infra/password.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import {
  makeCategory,
  makeColorway,
  makeProduct,
  makePromoCode,
  makeSku,
  makeSport,
  makeUser,
} from '../../support/factories.ts'
import { waitForBlockedQuery } from '../../support/locks.ts'
import { deliverMail } from '../../support/mail.ts'

const app = createApp()
type Tx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0]
const email = 'an@example.com'
const password = 'Chay-bo-moi-sang-7'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const bearer = async (userId: string, role: 'CUSTOMER' | 'ADMIN' = 'CUSTOMER') =>
  `Bearer ${await signAccessToken({ userId, role }, new Date())}`

/** Mật khẩu đổi trong lúc request đang chờ khoá khách, sau khi đã kiểm mật khẩu cũ. */
async function whilePasswordChanges(userId: string, send: () => PromiseLike<request.Response>) {
  const passwordHash = await hashPassword('mat-khau-vua-dat-lai')
  let pending: Promise<request.Response> | undefined
  await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`
    pending = Promise.resolve(send())
    await waitForBlockedQuery()
    await tx.user.update({ where: { id: userId }, data: { passwordHash } })
  })
  return pending
}

async function account() {
  return makeUser({ email, passwordHash: await hashPassword(password) })
}

const asAdmin = async () => bearer((await makeUser({ role: 'ADMIN' })).id, 'ADMIN')

describe('a session is not opened with a password that was just replaced', () => {
  it('FR-AUTH-02: refuses the login', async () => {
    const user = await account()

    const res = await whilePasswordChanges(user.id, () =>
      request(app).post('/api/v1/auth/login').send({ email, password }),
    )

    expect(res?.status).toBe(401)
    expect(await prisma.refreshToken.count()).toBe(0)
  })

  it('FR-ADM-14: opens no session for an account locked while signing in', async () => {
    const user = await account()

    const res = await whileAnotherWrites(
      (tx) => tx.user.update({ where: { id: user.id }, data: { lockedAt: new Date() } }),
      () => request(app).post('/api/v1/auth/login').send({ email, password }),
    )

    expect(res?.body.code).toBe('ACCOUNT_LOCKED')
    expect(await prisma.refreshToken.count()).toBe(0)
  })

  it('FR-AUTH-09: refuses the password change', async () => {
    const user = await account()
    const auth = await bearer(user.id)

    const res = await whilePasswordChanges(user.id, () =>
      request(app)
        .post('/api/v1/me/password')
        .set('Authorization', auth)
        .send({ currentPassword: password, newPassword: 'mat-khau-cua-ke-khac' }),
    )

    expect(res?.status).toBe(400)
    expect(await prisma.refreshToken.count()).toBe(0)
  })
})

/** Một thao tác khác đang giữ dòng: request phải chờ, rồi đọc giá trị sau khi nó xong. */
async function whileAnotherWrites(
  change: (tx: Tx) => Promise<unknown>,
  send: () => PromiseLike<request.Response>,
) {
  let pending: Promise<request.Response> | undefined
  await prisma.$transaction(async (tx) => {
    await change(tx)
    pending = Promise.resolve(send())
    await waitForBlockedQuery()
  })
  return pending
}

describe('the audit log', () => {
  it('FR-ADM-13: records nothing when a save changes nothing', async () => {
    const auth = await asAdmin()
    const sport = await makeSport({ name: 'Bơi' })

    const res = await request(app)
      .patch(`/api/v1/admin/sports/${sport.id}`)
      .set('Authorization', auth)
      .send({ name: 'Bơi', isActive: true })

    expect(res.status).toBe(200)
    expect(await prisma.auditLog.count()).toBe(0)
  })

  it.each([
    {
      what: 'product',
      make: async () => (await makeProduct({ name: 'Cũ' })).id,
      rename: (tx: Tx, id: string) =>
        tx.product.update({ where: { id }, data: { name: 'Vừa đổi' } }),
      path: '/admin/products',
      body: { version: 0, name: 'Mới' },
      before: { name: 'Vừa đổi' },
    },
    {
      what: 'colorway',
      make: async () => (await makeColorway({ name: 'Cũ' })).id,
      rename: (tx: Tx, id: string) =>
        tx.colorway.update({ where: { id }, data: { name: 'Vừa đổi' } }),
      path: '/admin/colorways',
      body: { version: 0, name: 'Mới' },
      before: { name: 'Vừa đổi' },
    },
    {
      what: 'sport',
      make: async () => (await makeSport({ name: 'Cũ' })).id,
      rename: (tx: Tx, id: string) => tx.sport.update({ where: { id }, data: { name: 'Vừa đổi' } }),
      path: '/admin/sports',
      body: { name: 'Mới' },
      before: { name: 'Vừa đổi' },
    },
    {
      what: 'promo code',
      make: async () => (await makePromoCode({ percent: 10 })).id,
      rename: (tx: Tx, id: string) => tx.promoCode.update({ where: { id }, data: { percent: 20 } }),
      path: '/admin/promo-codes',
      body: { version: 0, percent: 30 },
      before: { percent: 20 },
    },
  ])(
    'FR-ADM-13: takes the old value of a $what under its lock',
    async ({ make, rename, path, body, before }) => {
      const auth = await asAdmin()
      const id = await make()

      const res = await whileAnotherWrites(
        (tx) => rename(tx, id),
        () => request(app).patch(`/api/v1${path}/${id}`).set('Authorization', auth).send(body),
      )

      expect(res?.status).toBe(200)
      const log = await prisma.auditLog.findFirstOrThrow()
      expect(log.before).toMatchObject(before)
    },
  )
})

describe('two writes at the same time', () => {
  const statuses = async (...requests: PromiseLike<request.Response>[]) =>
    (await Promise.all(requests)).map((res) => res.status).toSorted()

  it('FR-AUTH-09: lets one reset link be used once', async () => {
    await account()
    await request(app).post('/api/v1/auth/forgot-password').send({ email })
    const [mail] = await deliverMail()
    const token = /#([\w-]{43})/.exec(mail?.text ?? '')?.[1]
    const reset = () =>
      request(app)
        .post('/api/v1/auth/reset-password')
        .send({ token, newPassword: 'mat-khau-moi-rat-dai' })

    expect(await statuses(reset(), reset())).toEqual([204, 400])
  })

  it('FR-ADM-04: accepts one of two stock saves made from the same number', async () => {
    const auth = await asAdmin()
    const sku = await makeSku({ stock: 5 })
    const save = (stock: number) =>
      request(app)
        .put(`/api/v1/admin/skus/${sku.id}/stock`)
        .set('Authorization', auth)
        .send({ stock, version: sku.version })

    expect(await statuses(save(8), save(9))).toEqual([200, 409])
  })

  it("FR-ADM-03: never leaves two categories as each other's parent", async () => {
    const auth = await asAdmin()
    const [a, b] = [await makeCategory(), await makeCategory()]
    const move = (id: string, parentId: string) =>
      request(app)
        .patch(`/api/v1/admin/categories/${id}`)
        .set('Authorization', auth)
        .send({ parentId })

    const [first, second] = await statuses(move(a.id, b.id), move(b.id, a.id))

    expect(first).toBe(200)
    expect(second).toBeGreaterThanOrEqual(400)
    expect(await prisma.category.count({ where: { parentId: null } })).toBe(1)
  })

  it('FR-NTF-05: two requests for the last stock alert slot add exactly one', async () => {
    const user = await makeUser()
    const auth = await bearer(user.id)
    const { id: colorwayId } = await makeColorway()
    const skus = await prisma.sku.createManyAndReturn({
      data: Array.from({ length: 101 }, (_, n) => ({
        colorwayId,
        size: `${n}`,
        sizeOrder: n,
        stock: 0,
      })),
    })
    const [first, second, ...waiting] = skus.map((sku) => sku.id)
    await prisma.stockAlert.createMany({
      data: waiting.map((skuId) => ({ userId: user.id, skuId })),
    })
    const ask = (skuId: string | undefined) =>
      request(app).post('/api/v1/me/stock-alerts').set('Authorization', auth).send({ skuId })

    const [ok, full] = await statuses(ask(first), ask(second))

    expect(ok).toBeLessThan(300)
    expect(full).toBeGreaterThanOrEqual(400)
    expect(await prisma.stockAlert.count()).toBe(100)
  })

  it('FR-ADM-01: adds a size once', async () => {
    const auth = await asAdmin()
    const colorway = await makeColorway()
    const add = () =>
      request(app)
        .post(`/api/v1/admin/colorways/${colorway.id}/skus`)
        .set('Authorization', auth)
        .send({ size: '42' })

    const [first, second] = await statuses(add(), add())

    expect(first).toBe(201)
    expect(second).toBeGreaterThanOrEqual(400)
    expect(second).toBeLessThan(500)
  })
})
