import request from 'supertest'
import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { config } from '../../../src/config.ts'
import { hashPassword } from '../../../src/modules/account/infra/password.ts'
import { totpAt } from '../../../src/modules/account/models/totp.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'

const app = createApp()
const PASSWORD = 'mat-khau-rat-dai-1'

beforeEach(resetDatabase)
afterEach(() => {
  config.STAFF_TWO_FACTOR_REQUIRED = undefined
})
afterAll(() => prisma.$disconnect())

/** Giải base32 như app xác thực làm khi người dùng gõ khoá vào. */
function decode(secret: string): Buffer {
  const table = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const bits = [...secret].map((c) => table.indexOf(c).toString(2).padStart(5, '0')).join('')
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)))
}

/** Mã của bước thời gian cách hiện tại `drift` bước; mỗi mã chỉ dùng được một lần. */
const codeFor = (secret: string, drift = 0) =>
  totpAt(decode(secret), Math.floor(Date.now() / 30_000) + drift)

async function staff(role: 'ADMIN' | 'CUSTOMER' = 'ADMIN') {
  const user = await makeUser({ role, passwordHash: await hashPassword(PASSWORD) })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role }, new Date())}`
  const post = (path: string, body: object) =>
    request(app).post(`/api/v1/me/two-factor${path}`).set('Authorization', auth).send(body)
  const login = (extra: object = {}) =>
    request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: PASSWORD, ...extra })
  const get = (path: string) => request(app).get(`/api/v1${path}`).set('Authorization', auth)
  return { user, post, login, get }
}

async function enabled() {
  const account = await staff()
  const { body } = await account.post('', { currentPassword: PASSWORD })
  const confirmed = await account.post('/confirmation', { code: codeFor(body.secret, -1) })
  expect(confirmed.status).toBe(200)
  const recoveryCodes: string[] = confirmed.body.recoveryCodes
  return { ...account, secret: body.secret as string, recoveryCodes }
}

describe('two-factor sign-in', () => {
  it('FR-AUTH-16: asks for a code and refuses a wrong one', async () => {
    const account = await enabled()

    expect((await account.login()).body.code).toBe('TWO_FACTOR_REQUIRED')
    expect((await account.login({ code: '000000' })).body.code).toBe('TWO_FACTOR_INVALID')
    expect((await account.login({ code: codeFor(account.secret) })).status).toBe(200)
  })

  it('FR-AUTH-16: a code works once', async () => {
    const account = await enabled()
    const code = codeFor(account.secret)

    expect((await account.login({ code })).status).toBe(200)
    expect((await account.login({ code })).body.code).toBe('TWO_FACTOR_INVALID')
  })

  it('FR-AUTH-16: a recovery code gets in once', async () => {
    const account = await enabled()
    const [code] = account.recoveryCodes

    expect((await account.login({ code })).status).toBe(200)
    expect((await account.login({ code })).body.code).toBe('TWO_FACTOR_INVALID')
  })

  it('NFR-05: guessing codes runs into the same limit as guessing passwords', async () => {
    const account = await enabled()

    for (let i = 0; i < 5; i++) await account.login({ code: '000000' })

    expect((await account.login({ code: codeFor(account.secret) })).status).toBe(429)
  })

  it('FR-AUTH-16: the database holds neither the secret nor the recovery codes', async () => {
    const account = await enabled()

    const user = await prisma.user.findUniqueOrThrow({ where: { id: account.user.id } })
    const codes = await prisma.recoveryCode.findMany()

    expect(user.totpSecret).not.toContain(account.secret)
    expect(codes).toHaveLength(8)
    expect(codes.map((row) => row.codeHash)).not.toContain(account.recoveryCodes[0])
  })

  it('FR-AUTH-16: turning it off takes the password and a code', async () => {
    const account = await enabled()
    const [code] = account.recoveryCodes

    expect((await account.post('/removal', { currentPassword: 'sai', code })).status).toBe(400)
    expect((await account.post('/removal', { currentPassword: PASSWORD, code })).status).toBe(204)
    expect((await account.login()).status).toBe(200)
  })

  it('FR-AUTH-16: customers cannot set it up', async () => {
    const customer = await staff('CUSTOMER')

    expect((await customer.post('', { currentPassword: PASSWORD })).status).toBe(403)
  })
})

describe('two-factor is mandatory for staff', () => {
  it('FR-AUTH-17: staff without it only reach the setup, and get in once it is on', async () => {
    config.STAFF_TWO_FACTOR_REQUIRED = true
    const account = await staff()

    const blocked = await account.get('/admin/users')
    expect(blocked.status).toBe(403)
    expect(blocked.body.code).toBe('TWO_FACTOR_SETUP_REQUIRED')
    expect((await account.get('/me/two-factor')).body).toMatchObject({
      enabled: false,
      required: true,
    })

    const { body } = await account.post('', { currentPassword: PASSWORD })
    expect((await account.post('/confirmation', { code: codeFor(body.secret) })).status).toBe(200)
    expect((await account.get('/admin/users')).status).toBe(200)
  })

  it('FR-AUTH-17: staff cannot turn it off, someone no longer staff can', async () => {
    const account = await enabled()
    config.STAFF_TWO_FACTOR_REQUIRED = true
    const removal = () =>
      account.post('/removal', { currentPassword: PASSWORD, code: account.recoveryCodes[0] })

    expect((await removal()).status).toBe(409)
    await prisma.user.update({ where: { id: account.user.id }, data: { role: 'CUSTOMER' } })
    expect((await removal()).status).toBe(204)
  })

  it('FR-AUTH-17: customers are not asked, and still cannot see /admin', async () => {
    config.STAFF_TWO_FACTOR_REQUIRED = true
    const customer = await staff('CUSTOMER')

    expect((await customer.login()).status).toBe(200)
    expect((await customer.get('/me/two-factor')).body.required).toBe(false)
    expect((await customer.get('/admin/users')).body.code).toBe('FORBIDDEN')
  })

  it('FR-AUTH-16: a setup racing a confirmation never replaces the confirmed key', async () => {
    const account = await staff()
    const { body } = await account.post('', { currentPassword: PASSWORD })

    await Promise.all([
      account.post('', { currentPassword: PASSWORD }),
      account.post('/confirmation', { code: codeFor(body.secret, -1) }),
    ])

    const { totpEnabledAt } = await prisma.user.findUniqueOrThrow({
      where: { id: account.user.id },
    })
    // Bên nào thắng cũng được, miễn khoá đã bật là khoá điện thoại đang giữ
    if (totpEnabledAt !== null)
      expect((await account.login({ code: codeFor(body.secret) })).status).toBe(200)
  })
})
