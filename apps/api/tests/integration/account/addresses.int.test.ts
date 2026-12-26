import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeAddress, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const body = {
  recipientName: 'Nguyễn An',
  phone: '+84 90 123 4567',
  province: 'Hà Nội',
  district: 'Quận Ba Đình',
  ward: 'Phường Kim Mã',
  street: '12 Kim Mã',
}

async function signedIn() {
  const user = await makeUser()
  const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
  const auth = { Authorization: `Bearer ${token}` }
  return {
    user,
    list: () => request(app).get('/api/v1/me/addresses').set(auth),
    create: (data: Record<string, unknown> = body) =>
      request(app).post('/api/v1/me/addresses').set(auth).send(data),
    update: (id: string, data: Record<string, unknown>) =>
      request(app).patch(`/api/v1/me/addresses/${id}`).set(auth).send(data),
    remove: (id: string) => request(app).delete(`/api/v1/me/addresses/${id}`).set(auth),
  }
}

const defaults = async (userId: string) =>
  (await prisma.address.findMany({ where: { userId, isDefault: true }, select: { id: true } })).map(
    (a) => a.id,
  )

describe('address book', () => {
  it('FR-AUTH-06: has no district unless given, and a new ward drops the old one', async () => {
    const me = await signedIn()
    const { district: _district, ...noDistrict } = body

    const created = await me.create(noDistrict)
    const legacy = await me.create()
    const moved = await me.update(legacy.body.id, { ward: 'Phường Ba Đình' })
    const renamed = await me.update(legacy.body.id, { recipientName: 'An' })

    expect(created.body.district).toBe('')
    expect(legacy.body.district).toBe('Quận Ba Đình')
    expect([moved.body.district, renamed.body.district]).toEqual(['', ''])
  })

  it('FR-AUTH-06: the first address becomes the default and the phone is normalized', async () => {
    const me = await signedIn()

    const res = await me.create()

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      id: expect.any(String),
      ...body,
      phone: '0901234567',
      isDefault: true,
    })
    expect((await me.list()).body.data).toEqual([res.body])
  })

  it('FR-AUTH-06: setting a new default clears the old one; the list puts it first', async () => {
    const me = await signedIn()
    const first = (await me.create()).body
    const second = (await me.create({ ...body, street: '34 Kim Mã' })).body
    expect(second.isDefault).toBe(false)

    const res = await me.update(second.id, { isDefault: true })

    expect(res.body.isDefault).toBe(true)
    expect(await defaults(me.user.id)).toEqual([second.id])
    expect((await me.list()).body.data.map((a: { id: string }) => a.id)).toEqual([
      second.id,
      first.id,
    ])
    expect((await me.create({ ...body, isDefault: true })).body.isDefault).toBe(true)
    expect(await defaults(me.user.id)).toHaveLength(1)
  })

  it('FR-AUTH-06: cannot unset the default directly', async () => {
    const me = await signedIn()
    const first = (await me.create()).body

    const res = await me.update(first.id, { isDefault: false })

    expect(res.status).toBe(400)
    expect(res.body.errors).toEqual([{ path: 'isDefault', message: expect.any(String) }])
  })

  it('FR-AUTH-06: deleting the default promotes the newest remaining address', async () => {
    const me = await signedIn()
    const old = await makeAddress({
      userId: me.user.id,
      isDefault: true,
      createdAt: new Date('2026-01-01'),
    })
    await makeAddress({ userId: me.user.id, createdAt: new Date('2026-02-01') })
    const newest = await makeAddress({ userId: me.user.id, createdAt: new Date('2026-03-01') })

    expect((await me.remove(old.id)).status).toBe(204)

    expect(await defaults(me.user.id)).toEqual([newest.id])
  })

  it('FR-AUTH-06: an 11th address answers 422 ADDRESS_LIMIT_REACHED', async () => {
    const me = await signedIn()
    for (let i = 0; i < 10; i += 1) await makeAddress({ userId: me.user.id, isDefault: i === 0 })

    const res = await me.create()

    expect(res.status).toBe(422)
    expect(res.body.code).toBe('ADDRESS_LIMIT_REACHED')
  })

  it('FR-AUTH-06: concurrent creates cannot pass 10 addresses or make two defaults', async () => {
    const me = await signedIn()
    for (let i = 0; i < 8; i += 1) await makeAddress({ userId: me.user.id })

    const results = await Promise.all(
      Array.from({ length: 4 }, () => me.create({ ...body, isDefault: true })),
    )

    expect(results.map((r) => r.status).toSorted()).toEqual([201, 201, 422, 422])
    expect(await prisma.address.count({ where: { userId: me.user.id } })).toBe(10)
    expect(await defaults(me.user.id)).toHaveLength(1)
  })

  it('FR-AUTH-06: another customer’s address is 404 for update and untouched by delete', async () => {
    const me = await signedIn()
    const someoneElse = await makeUser()
    const theirs = await makeAddress({ userId: someoneElse.id, isDefault: true })

    expect((await me.update(theirs.id, { street: 'Đổi' })).status).toBe(404)
    // DELETE luôn 204, kể cả khi không có gì của mình để xoá
    expect((await me.remove(theirs.id)).status).toBe(204)
    expect(
      (await me.update('0190f0e0-0000-7000-8000-00000000abcd', { street: 'Đổi' })).status,
    ).toBe(404)
    expect(await prisma.address.findUniqueOrThrow({ where: { id: theirs.id } })).toMatchObject({
      street: theirs.street,
    })
  })

  it('FR-AUTH-06: validates input and requires sign-in', async () => {
    const me = await signedIn()

    expect((await me.create({ ...body, phone: '0123' })).body.errors[0].path).toBe('phone')
    expect((await me.create({ ...body, userId: me.user.id })).status).toBe(400)
    expect((await me.update('khong-phai-uuid', { street: 'x' })).status).toBe(400)
    expect((await me.update((await me.create()).body.id, {})).status).toBe(400)
    expect((await request(app).get('/api/v1/me/addresses')).status).toBe(401)
  })
})
