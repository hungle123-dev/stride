import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeShopper } from '../../support/shopper.ts'

const app = createApp()

beforeEach(resetDatabase)

describe('PATCH /api/v1/me', () => {
  const patch = async (body: object) => {
    const { user, bearer } = await makeShopper(app, { quantity: 0 })
    const res = await request(app).patch('/api/v1/me').set('Authorization', bearer).send(body)
    const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
    return { res, user, saved }
  }

  it('FR-AUTH-08: renames the signed-in user, trimming spaces', async () => {
    const { res, user, saved } = await patch({ fullName: '  Trần Thị Bình ' })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      id: user.id,
      email: user.email,
      fullName: 'Trần Thị Bình',
      role: 'CUSTOMER',
      emailVerified: false,
      permissions: [],
    })
    expect(saved.fullName).toBe('Trần Thị Bình')
  })

  it.each([
    ['a blank name', { fullName: '   ' }],
    ['a role', { fullName: 'Bình', role: 'ADMIN' }],
  ])('FR-AUTH-08: rejects %s and changes nothing', async (_label, body) => {
    const { res, user, saved } = await patch(body)

    expect(res.status).toBe(400)
    expect(saved).toMatchObject({ fullName: user.fullName, role: 'CUSTOMER' })
  })

  it('FR-AUTH-08: requires signing in', async () => {
    expect((await request(app).patch('/api/v1/me').send({ fullName: 'A' })).status).toBe(401)
  })
})
