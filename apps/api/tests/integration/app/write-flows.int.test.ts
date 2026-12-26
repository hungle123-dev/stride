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
  makeSku,
  makeSport,
  makeUser,
} from '../../support/factories.ts'
import { waitForBlockedQuery } from '../../support/locks.ts'
import { deliverMail } from '../../support/mail.ts'

const app = createApp()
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

  it('FR-ADM-13: takes the old value of a product under its lock', async () => {
    const auth = await asAdmin()
    const product = await makeProduct({ name: 'Áo cũ' })
    let pending: Promise<request.Response> | undefined

    await prisma.$transaction(async (tx) => {
      await tx.product.update({ where: { id: product.id }, data: { name: 'Áo vừa đổi' } })
      pending = Promise.resolve(
        request(app)
          .patch(`/api/v1/admin/products/${product.id}`)
          .set('Authorization', auth)
          .send({ name: 'Áo mới' }),
      )
      await waitForBlockedQuery()
    })
    await pending

    const log = await prisma.auditLog.findFirstOrThrow()
    expect(log.before).toEqual({ name: 'Áo vừa đổi' })
  })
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
