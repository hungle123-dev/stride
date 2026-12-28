import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

async function signIn() {
  const user = await makeUser({ role: 'SALES' })
  const auth = `Bearer ${await signAccessToken({ userId: user.id, role: 'SALES' }, new Date())}`
  const post = (path: string, body: object) =>
    request(app).post(`/api/v1/admin${path}`).set('Authorization', auth).send(body)
  const patch = (path: string, body: object) =>
    request(app).patch(`/api/v1/admin${path}`).set('Authorization', auth).send(body)
  return { post, patch }
}

const names = async (path: 'categories' | 'sports') =>
  (await request(app).get(`/api/v1/${path}`)).body.data

describe('admin categories and sports', () => {
  it('FR-ADM-15: creates a child category with a slug from its name', async () => {
    const { post } = await signIn()
    const parent = (await post('/categories', { name: 'Giày' })).body

    const child = await post('/categories', { name: 'Đá bóng', parentId: parent.id })

    expect(child.status).toBe(201)
    expect(child.body).toMatchObject({ slug: 'da-bong', isActive: true, productCount: 0 })
    expect((await post('/categories', { name: 'Đá bóng' })).body.code).toBe('SLUG_TAKEN')
    expect(await names('categories')).toMatchObject([
      { slug: 'giay', children: [{ slug: 'da-bong' }] },
    ])
  })

  it('FR-ADM-15: keeps at most two levels', async () => {
    const { post, patch } = await signIn()
    const root = (await post('/categories', { name: 'Giày' })).body
    const child = (await post('/categories', { name: 'Chạy bộ', parentId: root.id })).body
    const other = (await post('/categories', { name: 'Phụ kiện' })).body

    const third = await post('/categories', { name: 'Đường mòn', parentId: child.id })
    const itself = await patch(`/categories/${other.id}`, { parentId: other.id })
    const withChildren = await patch(`/categories/${root.id}`, { parentId: other.id })

    expect([third.status, itself.status, withChildren.status]).toEqual([400, 400, 400])
  })

  it('FR-ADM-15: hiding removes it from the menu but keeps the slug', async () => {
    const { post, patch } = await signIn()
    const root = (await post('/categories', { name: 'Giày' })).body
    await post('/categories', { name: 'Chạy bộ', parentId: root.id })
    const sport = (await post('/sports', { name: 'Yoga' })).body

    const renamed = await patch(`/categories/${root.id}`, { name: 'Giầy dép', isActive: false })
    await patch(`/sports/${sport.id}`, { isActive: false })

    expect(renamed.body).toMatchObject({ name: 'Giầy dép', slug: 'giay', isActive: false })
    expect(await names('categories')).toEqual([])
    expect(await names('sports')).toEqual([])
    const logs = await prisma.auditLog.findMany({ where: { action: 'category.update' } })
    expect(logs).toMatchObject([{ before: { name: 'Giày', isActive: true } }])
  })

  it('FR-ADM-15: renaming to a name already in use is refused', async () => {
    const { post, patch } = await signIn()
    await post('/categories', { name: 'Giày' })
    const other = (await post('/categories', { name: 'Phụ kiện' })).body
    await post('/sports', { name: 'Yoga' })
    const sport = (await post('/sports', { name: 'Chạy bộ' })).body

    const category = await patch(`/categories/${other.id}`, { name: 'giày' })
    const renamed = await patch(`/sports/${sport.id}`, { name: 'Yoga' })

    expect([category.body.code, renamed.body.code]).toEqual(['SLUG_TAKEN', 'SLUG_TAKEN'])
    expect((await patch(`/sports/${sport.id}`, { name: 'CHẠY BỘ' })).status).toBe(200)
  })
})
