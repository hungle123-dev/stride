import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'
import { deliverMail } from '../../support/mail.ts'

const app = createApp()
const password = 'Chay-bo-moi-sang-7'
const typo = 'an@gmial.com'
const right = 'an@example.com'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function signUp() {
  const res = await request(app)
    .post('/api/v1/auth/register')
    .send({ email: typo, password, fullName: 'Nguyễn An' })
  const auth = `Bearer ${res.body.accessToken as string}`
  return (email: string, currentPassword = password) =>
    request(app)
      .post('/api/v1/me/email')
      .set('Authorization', auth)
      .send({ email, currentPassword })
}

const tokenIn = (mail: { text: string } | undefined) =>
  /#([\w-]{43})/.exec(mail?.text ?? '')?.[1] ?? ''

describe('POST /api/v1/me/email', () => {
  it('FR-AUTH-13: fixes a mistyped address and only the new link works', async () => {
    const changeEmail = await signUp()
    const [old] = await deliverMail()

    const res = await changeEmail(right)

    expect(res.body).toMatchObject({ email: right, emailVerified: false })
    const verify = (token: string) => request(app).post('/api/v1/auth/verify-email').send({ token })
    expect((await verify(tokenIn(old))).status).toBe(400)
    const [mail] = await deliverMail()
    expect(mail?.to).toBe(right)
    expect((await verify(tokenIn(mail))).status).toBe(204)
  })

  it('FR-AUTH-13: refuses a wrong password, a taken address and a verified account', async () => {
    const changeEmail = await signUp()
    await makeUser({ email: 'binh@example.com' })

    expect((await changeEmail(right, 'sai-mat-khau-1')).body.errors[0].path).toBe('currentPassword')
    expect((await changeEmail('binh@example.com')).body.code).toBe('EMAIL_TAKEN')
    await prisma.user.update({ where: { email: typo }, data: { emailVerifiedAt: new Date() } })
    expect((await changeEmail(right)).status).toBe(403)
    expect(await prisma.user.count({ where: { email: typo } })).toBe(1)
  })
})

describe('password changed notice', () => {
  const notices = async () =>
    (await deliverMail()).filter((mail) => mail.subject === 'Mật khẩu Stride vừa được đổi')

  it('FR-AUTH-14: mails the owner after a change and after a reset', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: right, password, fullName: 'Nguyễn An' })
    await request(app)
      .post('/api/v1/me/password')
      .set('Authorization', `Bearer ${res.body.accessToken as string}`)
      .send({ currentPassword: password, newPassword: 'mat-khau-moi-2026' })

    expect((await notices()).map((mail) => mail.to)).toEqual([right])

    await request(app).post('/api/v1/auth/forgot-password').send({ email: right })
    const reset = (await deliverMail()).find((mail) => mail.subject.startsWith('Đặt lại'))
    await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ token: tokenIn(reset), newPassword: password })

    expect((await notices()).map((mail) => mail.to)).toEqual([right])
  })
})
