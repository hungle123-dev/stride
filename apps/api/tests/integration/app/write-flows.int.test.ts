import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { hashPassword } from '../../../src/modules/account/infra/password.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeProduct, makeSport, makeUser } from '../../support/factories.ts'
import { waitForBlockedQuery } from '../../support/locks.ts'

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
  const asAdmin = async () => bearer((await makeUser({ role: 'ADMIN' })).id, 'ADMIN')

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
