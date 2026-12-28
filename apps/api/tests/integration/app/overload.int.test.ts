import request from 'supertest'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { Prisma } from '../../../src/generated/prisma/client.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeSku, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterEach(() => vi.restoreAllMocks())
afterAll(async () => {
  await prisma.$disconnect()
})

const busy = () =>
  new Prisma.PrismaClientKnownRequestError('Unable to start a transaction in the given time.', {
    code: 'P2028',
    clientVersion: 'test',
  })
const login = () =>
  request(app).post('/api/v1/auth/login').send({ email: 'a@example.com', password: 'sai-mat-khau' })

describe('overload', () => {
  it('NFR-14: a plain query that gets no connection in time answers 503, not 500', async () => {
    vi.spyOn(prisma.user, 'findUnique').mockRejectedValueOnce(busy())

    const response = await login()

    expect(response.status).toBe(503)
    expect(response.headers['retry-after']).toBe('5')
    expect(response.body).toMatchObject({ code: 'SERVICE_UNAVAILABLE' })
  })

  it('NFR-14: a write that waits too long for a locked row answers 503', async () => {
    const user = await makeUser()
    const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'CUSTOMER' }, new Date())}`
    const sku = await makeSku()
    let locked = () => {}
    let release = () => {}
    const isLocked = new Promise<void>((resolve) => (locked = resolve))
    const holding = prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id}::uuid FOR UPDATE`
        locked()
        await new Promise<void>((resolve) => (release = resolve))
      },
      { timeout: 25_000 },
    )
    await isLocked

    const response = await request(app)
      .put(`/api/v1/cart/items/${sku.id}`)
      .set('Authorization', auth)
      .send({ quantity: 1 })
    release()

    expect(response.status).toBe(503)
    await holding
  }, 30_000)
})
