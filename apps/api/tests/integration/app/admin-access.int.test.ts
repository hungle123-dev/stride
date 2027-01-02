import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { apiRouter } from '../../../src/routes.ts'
import { listRoutes, type RouteInfo } from '../../../src/shared/http/openapi.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { can, type Permission, type Role } from '../../../src/shared/models/role.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

// TC-SEC-02: đọc route từ router, nên route quản trị thêm sau tự vào danh sách kiểm tra
const adminRoutes = listRoutes(apiRouter).filter((route) => route.path.startsWith('/admin'))
const SOME_ID = '01970000-0000-7000-8000-000000000000'

function call({ method, path }: Pick<RouteInfo, 'method' | 'path'>, token?: string) {
  const req = request(app)[method](`/api/v1${path.replace(/:\w+/g, SOME_ID)}`)
  return token === undefined ? req : req.set('Authorization', `Bearer ${token}`)
}

// FR-ADM-12: quyền của từng route. Route quản trị mới phải thêm vào đây, không thì test đỏ.
const ROUTE_PERMISSIONS: Record<string, Permission> = {
  'get /admin/products': 'catalog:manage',
  'post /admin/products': 'catalog:manage',
  'get /admin/products/:id': 'catalog:manage',
  'patch /admin/products/:id': 'catalog:manage',
  'post /admin/products/:id/colorways': 'catalog:manage',
  'patch /admin/colorways/:id': 'catalog:manage',
  'post /admin/colorways/:id/skus': 'catalog:manage',
  'get /admin/skus': 'stock:view',
  'patch /admin/skus/:id': 'catalog:manage',
  'put /admin/skus/:id/stock': 'stock:edit',
  'get /admin/dashboard': 'report:view',
  'get /admin/orders': 'order:manage',
  'get /admin/orders/:code': 'order:manage',
  'post /admin/orders/:code/transitions': 'order:manage',
  'patch /admin/orders/:code/tracking': 'order:manage',
  'post /admin/orders/:code/payments/:paymentId/refund': 'refund:record',
  'post /admin/orders/:code/payments/:paymentId/review': 'refund:record',
  'get /admin/payment-reconciliations': 'refund:record',
  'get /admin/promo-codes': 'promo:manage',
  'post /admin/promo-codes': 'promo:manage',
  'patch /admin/promo-codes/:id': 'promo:manage',
  'get /admin/returns': 'return:manage',
  'get /admin/drops': 'catalog:manage',
  'post /admin/drops': 'catalog:manage',
  'patch /admin/drops/:id': 'catalog:manage',
  'delete /admin/drops/:id': 'catalog:manage',
  'post /admin/returns/:id/transitions': 'return:manage',
  'get /admin/audit-logs': 'audit:view',
  'get /admin/users': 'user:manage',
  'patch /admin/users/:id': 'user:manage',
  'get /admin/categories': 'catalog:manage',
  'post /admin/categories': 'catalog:manage',
  'patch /admin/categories/:id': 'catalog:manage',
  'get /admin/sports': 'catalog:manage',
  'post /admin/sports': 'catalog:manage',
  'patch /admin/sports/:id': 'catalog:manage',
  'get /admin/exports/orders.csv': 'report:view',
  'get /admin/exports/revenue.csv': 'report:view',
  'get /admin/uploads': 'catalog:manage',
  'post /admin/uploads': 'catalog:manage',
  'get /admin/reviews': 'review:moderate',
  'patch /admin/reviews/:id': 'review:moderate',
}
const STAFF = ['WAREHOUSE', 'SALES', 'ADMIN'] as const
const keyOf = ({ method, path }: Pick<RouteInfo, 'method' | 'path'>) => `${method} ${path}`

async function tokenFor(role: Role, tokenRole: Role = role) {
  const user = await makeUser({ role })
  return signAccessToken({ userId: user.id, role: tokenRole }, new Date())
}

describe('/api/v1/admin/*', () => {
  it('FR-ADM-12: every admin route declares a permission in this table', () => {
    expect(adminRoutes.map(keyOf).toSorted()).toEqual(Object.keys(ROUTE_PERMISSIONS).toSorted())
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

  it.each(adminRoutes)('FR-ADM-12: $method $path only for roles that may', async (route) => {
    const permission = ROUTE_PERMISSIONS[keyOf(route)]
    if (permission === undefined) throw new Error(`Missing permission for ${keyOf(route)}`)
    for (const role of STAFF) {
      const res = await call(route, await tokenFor(role))

      expect({ role, forbidden: res.status === 403 }).toEqual({
        role,
        forbidden: !can(role, permission),
      })
    }
  })

  it('FR-ADM-12: a demoted admin loses access even with an old token', async () => {
    const token = await tokenFor('CUSTOMER', 'ADMIN')

    const res = await call({ method: 'get', path: '/admin/orders' }, token)

    expect(res.status).toBe(403)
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
