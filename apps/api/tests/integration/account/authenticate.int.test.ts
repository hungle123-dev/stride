import express from 'express'
import { SignJWT } from 'jose'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { config } from '../../../src/config.ts'
import { authenticate, requirePermission } from '../../../src/shared/http/authenticate.ts'
import { errorHandler } from '../../../src/shared/http/error-handler.ts'
import { requestId } from '../../../src/shared/http/request-id.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` })

describe('GET /api/v1/me', () => {
  it('AUTH-05: returns the signed-in user', async () => {
    const user = await makeUser({ email: 'an@example.com', fullName: 'Nguyễn An' })
    const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())

    const res = await request(app).get('/api/v1/me').set(bearer(token))

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      id: user.id,
      email: 'an@example.com',
      fullName: 'Nguyễn An',
      role: 'CUSTOMER',
      emailVerified: false,
      permissions: [],
    })
  })

  it('AUTH-05: answers 401 UNAUTHENTICATED for a missing, malformed, expired or forged token', async () => {
    const user = await makeUser()
    const hourAgo = new Date(Date.now() - 3_600_000)
    const expired = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, hourAgo)
    const forged = await new SignJWT({ role: 'ADMIN' })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(user.id)
      .setExpirationTime('1h')
      .sign(new TextEncoder().encode(`${config.JWT_SECRET}-khac`))
    const headers = [
      {},
      { Authorization: 'Basic YWJjOmRlZg==' },
      bearer('abc'),
      bearer(expired),
      bearer(forged),
    ]

    for (const header of headers) {
      const res = await request(app).get('/api/v1/me').set(header)
      expect(res.status).toBe(401)
      expect(res.body.code).toBe('UNAUTHENTICATED')
      expect(res.headers['www-authenticate']).toBe('Bearer')
    }
  })

  it('AUTH-05: answers 401 when the account no longer exists', async () => {
    const user = await makeUser()
    const token = await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())
    await prisma.user.delete({ where: { id: user.id } })

    const res = await request(app).get('/api/v1/me').set(bearer(token))

    expect(res.status).toBe(401)
  })
})

describe('requirePermission', () => {
  // App nhỏ chỉ có hai middleware đó; route quản trị thật kiểm ở admin-access.int.test.ts
  const adminOnly = express()
    .use(requestId)
    .get('/admin-only', authenticate, requirePermission('report:view'), (_req, res) => {
      res.json({ ok: true })
    })
    .use(errorHandler)
  const as = async (role: 'CUSTOMER' | 'ADMIN') =>
    request(adminOnly)
      .get('/admin-only')
      .set(
        bearer(
          await signAccessToken(
            { userId: '0190f0e0-0000-7000-8000-000000000001', role },
            new Date(),
          ),
        ),
      )

  it('FR-AUTH-07: lets an ADMIN through', async () => {
    expect((await as('ADMIN')).status).toBe(200)
  })

  it('FR-AUTH-07: answers 403 FORBIDDEN to a CUSTOMER', async () => {
    const res = await as('CUSTOMER')

    expect(res.status).toBe(403)
    expect(res.body.code).toBe('FORBIDDEN')
  })

  it('FR-AUTH-07: answers 401 before checking the role when there is no token', async () => {
    expect((await request(adminOnly).get('/admin-only')).status).toBe(401)
  })
})
