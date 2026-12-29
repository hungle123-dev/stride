import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makePromoCode, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)

const PATH = '/api/v1/admin/promo-codes'

const input = {
  code: ' tet2027 ',
  percent: 15,
  maxUses: 50,
  expiresAt: '2027-02-01T00:00:00+07:00',
}

async function asAdmin() {
  const admin = await makeUser({ role: 'ADMIN' })
  const token = await signAccessToken({ userId: admin.id, role: 'ADMIN' }, new Date())
  const bearer = `Bearer ${token}`
  return {
    list: () => request(app).get(PATH).set('Authorization', bearer),
    create: (body: object) => request(app).post(PATH).set('Authorization', bearer).send(body),
    // Như trang quản trị: gửi kèm phiên bản đang thấy
    update: async (id: string, body: object) => {
      const row = await prisma.promoCode.findUnique({ where: { id: id.toLowerCase() } })
      return request(app)
        .patch(`${PATH}/${id}`)
        .set('Authorization', bearer)
        .send({ version: row?.version ?? 0, ...body })
    },
  }
}

describe('/api/v1/admin/promo-codes', () => {
  it('FR-ADM-11: creates a code in upper case and lists it', async () => {
    const admin = await asAdmin()

    const created = await admin.create(input)

    expect(created.status).toBe(201)
    expect(created.body).toMatchObject({
      code: 'TET2027',
      percent: 15,
      maxUses: 50,
      usedCount: 0,
      isActive: true,
      expiresAt: '2027-01-31T17:00:00.000Z',
    })
    expect((await admin.list()).body.data).toEqual([created.body])
  })

  it('BR-24: sets and clears the limit per customer', async () => {
    const admin = await asAdmin()

    const created = await admin.create({ ...input, perUserLimit: 2 })
    const cleared = await admin.update(created.body.id, { perUserLimit: null })

    expect([created.body.perUserLimit, cleared.body.perUserLimit]).toEqual([2, null])
  })

  it('FR-ADM-11: refuses an expiry in the past and says why in Vietnamese', async () => {
    const admin = await asAdmin()

    const res = await admin.create({ ...input, expiresAt: '2020-01-01T00:00:00+07:00' })
    const blank = await admin.create({ ...input, maxUses: null })

    expect(res.body.errors).toEqual([{ path: 'expiresAt', message: 'Hạn phải ở tương lai' }])
    expect(blank.body.errors).toEqual([{ path: 'maxUses', message: 'Nhập số lượt' }])
  })

  it('FR-ADM-11: refuses a code that already exists', async () => {
    const admin = await asAdmin()
    await makePromoCode({ code: 'TET2027' })

    const res = await admin.create(input)

    expect(res.status).toBe(409)
    expect(res.body.code).toBe('PROMO_CODE_TAKEN')
  })

  it('FR-ADM-11: refuses a discount above 90 percent (BR-24)', async () => {
    const admin = await asAdmin()

    expect((await admin.create({ ...input, percent: 91 })).status).toBe(400)
  })

  it('FR-ADM-11: switches a code off without touching the rest', async () => {
    const admin = await asAdmin()
    const promo = await makePromoCode({ percent: 20 })

    const res = await admin.update(promo.id, { isActive: false })

    expect(res.body).toMatchObject({ code: promo.code, percent: 20, isActive: false })
  })

  it('BR-24: refuses fewer uses than the code already had', async () => {
    const admin = await asAdmin()
    const promo = await makePromoCode({ maxUses: 10, usedCount: 3 })

    const res = await admin.update(promo.id, { maxUses: 2 })

    expect(res.status).toBe(400)
    expect(res.body.errors).toEqual([{ path: 'maxUses', message: 'Đã có 3 lượt dùng' }])
  })

  it('FR-ADM-11: keeps the code itself unchangeable', async () => {
    const admin = await asAdmin()
    const promo = await makePromoCode()

    expect((await admin.update(promo.id, { code: 'OTHER' })).status).toBe(400)
    const missing = '01890000-0000-7000-8000-000000000000'
    expect((await admin.update(missing, { isActive: false })).status).toBe(404)
  })

  it('FR-ADM-11: saving a code over a newer edit is refused', async () => {
    const admin = await asAdmin()
    const promo = await makePromoCode({ percent: 10 })
    await admin.update(promo.id, { percent: 20 })

    const late = await admin.update(promo.id, { version: 0, percent: 30 })

    expect(late.body.code).toBe('VERSION_CONFLICT')
    const row = await prisma.promoCode.findUniqueOrThrow({ where: { id: promo.id } })
    expect(row).toMatchObject({ percent: 20, version: 1 })
  })
})
