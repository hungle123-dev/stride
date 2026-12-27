import request from 'supertest'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { Prisma } from '../../../src/generated/prisma/client.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'

const app = createApp()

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
})
