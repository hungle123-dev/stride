import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { config } from '../../../src/config.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const password = 'mat-khau-dai-9'

async function signIn() {
  const user = await makeUser({ role: 'ADMIN' })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'ADMIN' }, new Date())}`
  const list = (query = '') =>
    request(app).get(`/api/v1/admin/users${query}`).set('Authorization', auth)
  const patch = (id: string, body: object) =>
    request(app).patch(`/api/v1/admin/users/${id}`).set('Authorization', auth).send(body)
  const get = (path: string) => request(app).get(`/api/v1${path}`).set('Authorization', auth)
  return { user, list, get, patch }
}

/** Khách đăng ký thật, để có mật khẩu và cookie refresh. */
async function register() {
  const email = 'an@example.com'
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ email, password, fullName: 'Nguyễn An' })
  const cookie = res.headers['set-cookie'] as unknown as string[]
  await prisma.user.update({ where: { email }, data: { emailVerifiedAt: new Date() } })
  const login = (attempt = password) =>
    request(app).post('/api/v1/auth/login').send({ email, password: attempt })
  const refresh = () =>
    request(app).post('/api/v1/auth/refresh').set('Origin', config.WEB_ORIGIN).set('Cookie', cookie)
  return { id: res.body.user.id as string, login, refresh }
}

describe('admin users', () => {
  it('FR-ADM-14: finds accounts by name or email and by role', async () => {
    const { list } = await signIn()
    await register()

    expect((await list('?q=nguyễn')).body.data).toMatchObject([
      { email: 'an@example.com', role: 'CUSTOMER', isLocked: false, orderCount: 0 },
    ])
    expect((await list('?role=ADMIN')).body.meta.total).toBe(1)
  })

  it('FR-ADM-14: searches without accents and takes % and _ literally', async () => {
    const { list } = await signIn()
    await register()

    expect((await list('?q=nguyen')).body.meta.total).toBe(1)
    expect((await list('?q=%25')).body.meta.total).toBe(0)
    expect((await list('?q=_')).body.meta.total).toBe(0)
  })

  // Danh sách id gửi kèm câu lệnh từng làm vỡ giới hạn tham số của PostgreSQL
  it('FR-ADM-09: searching works when the name matches tens of thousands of accounts', async () => {
    const { list, get } = await signIn()
    await prisma.$executeRaw`
      INSERT INTO users (id, email, password_hash, full_name)
      SELECT gen_random_uuid(), 'khach-' || n || '@example.com', 'x', 'Khách ' || n
      FROM generate_series(1, 70000) n`

    expect((await list('?q=khach')).body.meta.total).toBe(70000)
    expect((await get('/admin/orders?q=khach')).status).toBe(200)
    expect((await get('/admin/audit-logs?actor=khach')).status).toBe(200)
  })

  it('FR-ADM-14: locking ends every session and blocks signing in until unlocked', async () => {
    const { patch } = await signIn()
    const customer = await register()

    expect((await patch(customer.id, { isLocked: true })).body.isLocked).toBe(true)

    expect((await customer.refresh()).status).toBe(401)
    const locked = await customer.login()
    expect([locked.status, locked.body.code]).toEqual([403, 'ACCOUNT_LOCKED'])
    // Sai mật khẩu vẫn là lỗi chung: không dò được tài khoản nào đang bị khoá
    expect((await customer.login('sai-mat-khau')).body.code).toBe('INVALID_CREDENTIALS')

    await patch(customer.id, { isLocked: false })
    expect((await customer.login()).status).toBe(200)
    const actions = await prisma.auditLog.findMany({ orderBy: { createdAt: 'asc' } })
    expect(actions.map((log) => log.action)).toEqual(['user.lock', 'user.lock'])
  })

  it('FR-ADM-14: refuses a staff role for an unverified email', async () => {
    const { patch } = await signIn()
    const user = await makeUser()

    const res = await patch(user.id, { role: 'SALES' })

    expect(res.status).toBe(403)
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).role).toBe('CUSTOMER')
  })

  it('FR-ADM-14: changes a role but never your own account', async () => {
    const { user, patch } = await signIn()
    const customer = await register()

    expect((await patch(customer.id, { role: 'SALES' })).body.role).toBe('SALES')
    expect((await patch(user.id, { role: 'CUSTOMER' })).status).toBe(403)
    expect((await patch(user.id, { isLocked: true })).status).toBe(403)
    expect(await prisma.auditLog.findMany()).toMatchObject([
      { action: 'user.role', before: { role: 'CUSTOMER' }, after: { role: 'SALES' } },
    ])
  })

  it('FR-ADM-14: an upper-case id is still my own account', async () => {
    const { user, patch } = await signIn()

    const res = await patch(user.id.toUpperCase(), { isLocked: true })

    expect(res.status).toBe(403)
  })

  it('FR-ADM-14: two admins demoting each other at once still leave one', async () => {
    const first = await signIn()
    const second = await signIn()

    const results = await Promise.all([
      first.patch(second.user.id, { role: 'CUSTOMER' }),
      second.patch(first.user.id, { isLocked: true }),
    ])

    expect(results.map((res) => res.status).toSorted()).toEqual([200, 403])
    expect(await prisma.user.count({ where: { role: 'ADMIN', lockedAt: null } })).toBe(1)
  })
})
