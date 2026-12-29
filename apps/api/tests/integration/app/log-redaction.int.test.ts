import { Writable } from 'node:stream'
import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { config } from '../../../src/config.ts'
import { createLogger } from '../../../src/shared/infra/logger.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'

const lines: string[] = []
const sink = new Writable({
  write(chunk: Buffer, _encoding, done) {
    lines.push(chunk.toString())
    done()
  },
})
const app = createApp({ logger: createLogger(sink, 'trace') })
const origin = new URL(config.WEB_ORIGIN).origin
const password = 'Chay-bo-moi-sang-7'

beforeEach(async () => {
  await resetDatabase()
  lines.length = 0
})
afterAll(async () => {
  await prisma.$disconnect()
})

const cookieOf = (res: request.Response) =>
  ([] as string[]).concat(res.headers['set-cookie'] ?? [])[0]?.split(';')[0] ?? ''

describe('request logs', () => {
  it('NFR-04: TC-SEC-06 never contain passwords, tokens, Authorization or cookies', async () => {
    const registered = await request(app)
      .post('/api/v1/auth/register')
      .send({ email: 'an@example.com', password, fullName: 'Nguyễn An' })
    const loggedIn = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'an@example.com', password })
    await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'an@example.com', password: 'sai-mat-khau-1' })
    const refreshed = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', origin)
      .set('Cookie', cookieOf(loggedIn))
    // Quá khoảng ân hạn thì dùng lại token cũ mới bị coi là lộ
    await prisma.refreshToken.updateMany({
      where: { revokedAt: { not: null } },
      data: { revokedAt: new Date(Date.now() - 60_000) },
    })
    const reused = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Origin', origin)
      .set('Cookie', cookieOf(loggedIn))
    expect(reused.body.code).toBe('TOKEN_REUSED')
    await request(app)
      .get('/api/v1/me')
      .set('Authorization', `Bearer ${refreshed.body.accessToken}`)
    await request(app)
      .post('/api/v1/auth/logout')
      .set('Origin', origin)
      .set('Cookie', cookieOf(refreshed))

    const secrets = [
      password,
      'sai-mat-khau-1',
      ...[registered, loggedIn, refreshed].flatMap((res) => [
        res.body.accessToken as string,
        cookieOf(res).slice('stride_rt='.length),
      ]),
    ]
    expect(secrets.every((secret) => secret.length >= 14)).toBe(true)
    const log = lines.join('')
    expect(lines.length).toBeGreaterThanOrEqual(6)
    for (const secret of secrets) expect(log).not.toContain(secret)
    // Sự kiện bảo mật được ghi ở mức warn (08-operations mục 4), cũng không kèm bí mật
    const entries = lines.map((line) => JSON.parse(line) as { level: number; code?: string })
    expect(entries.filter((entry) => entry.level === 40).map((entry) => entry.code)).toEqual([
      'INVALID_CREDENTIALS',
      'TOKEN_REUSED',
    ])
    expect(log).not.toContain('"headers"')
  })

  it('NFR-04: TC-SEC-06 log the path without its query string, headers or caller address', async () => {
    await request(app)
      .get('/api/v1/products?q=an@example.com')
      .set('X-Forwarded-For', '203.0.113.7')

    const log = lines.join('')
    expect(log).toContain('"url":"/api/v1/products"')
    expect(log).not.toContain('an@example.com')
    expect(log).not.toContain('203.0.113.7')
    expect(log).not.toContain('"headers"')
  })
})
