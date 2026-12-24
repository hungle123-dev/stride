import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { apiRouter } from '../../../src/routes.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'
import { listRoutes, type RouteInfo } from '../../support/routes.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

// TC-SEC-02: đọc route từ router, nên route quản trị thêm sau tự vào danh sách kiểm tra
const adminRoutes = listRoutes(apiRouter).filter((route) => route.path.startsWith('/admin'))
const SOME_ID = '01970000-0000-7000-8000-000000000000'

function call({ method, path }: RouteInfo, token?: string) {
  const req = request(app)[method](`/api/v1${path.replace(/:\w+/g, SOME_ID)}`)
  return token === undefined ? req : req.set('Authorization', `Bearer ${token}`)
}

async function tokenFor(role: 'CUSTOMER' | 'ADMIN') {
  const user = await makeUser({ role })
  return signAccessToken({ userId: user.id, role }, new Date())
}

describe('/api/v1/admin/*', () => {
  it('FR-AUTH-07: finds the admin routes in the router', () => {
    expect(adminRoutes).toEqual(
      expect.arrayContaining([
        { method: 'get', path: '/admin/products' },
        { method: 'post', path: '/admin/products' },
        { method: 'get', path: '/admin/products/:id' },
        { method: 'patch', path: '/admin/products/:id' },
        { method: 'post', path: '/admin/products/:id/colorways' },
        { method: 'patch', path: '/admin/colorways/:id' },
        { method: 'post', path: '/admin/colorways/:id/skus' },
        { method: 'put', path: '/admin/skus/:id/stock' },
        { method: 'get', path: '/admin/skus/low-stock' },
        { method: 'get', path: '/admin/orders' },
        { method: 'get', path: '/admin/orders/:code' },
        { method: 'post', path: '/admin/orders/:code/transitions' },
        { method: 'post', path: '/admin/orders/:code/payments/:paymentId/refund' },
        { method: 'get', path: '/admin/reviews' },
        { method: 'patch', path: '/admin/reviews/:id' },
      ]),
    )
  })

  it.each(adminRoutes)('FR-AUTH-07: $method $path → 401 without a token', async (route) => {
    const res = await call(route)

    expect(res.status).toBe(401)
    expect(res.body.code).toBe('UNAUTHENTICATED')
  })

  it.each(adminRoutes)('FR-AUTH-07: $method $path → 403 for a customer', async (route) => {
    const res = await call(route, await tokenFor('CUSTOMER'))

    expect(res.status).toBe(403)
    expect(res.body.code).toBe('FORBIDDEN')
  })

  it('FR-AUTH-07: an unknown admin path answers 403, not 404, to a customer', async () => {
    const customer = await call(
      { method: 'get', path: '/admin/khong-co' },
      await tokenFor('CUSTOMER'),
    )
    const admin = await call({ method: 'get', path: '/admin/khong-co' }, await tokenFor('ADMIN'))

    expect(customer.status).toBe(403)
    expect(admin.status).toBe(404)
  })
})
