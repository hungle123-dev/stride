import request from 'supertest'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../../src/app.ts'
import * as productService from '../../../src/modules/catalog/services/product.service.ts'
import { catalogCache, createCatalogCache } from '../../../src/shared/infra/catalog-cache.ts'
import { catalogCacheRequests } from '../../../src/shared/infra/metrics.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeColorway, makeProduct, makeUser } from '../../support/factories.ts'

// Mặc định test không bật cache; file này bật trước khi config được đọc
vi.hoisted(() => {
  process.env['CACHE_URL'] = process.env['REDIS_URL']
})

const app = createApp()

beforeEach(async () => {
  await resetDatabase()
  await catalogCache.invalidate()
})
afterAll(async () => {
  await catalogCache.close()
  await prisma.$disconnect()
})

const cacheHits = async () =>
  (await catalogCacheRequests.get()).values.find((v) => v.labels['result'] === 'hit')?.value ?? 0

const total = async () => (await request(app).get('/api/v1/products')).body.meta.total

describe('catalog cache', () => {
  it('NFR-14: serves the stored copy until staff change the catalog', async () => {
    const admin = await makeUser({ role: 'ADMIN' })
    const auth = `Bearer ${await signAccessToken({ userId: admin.id, role: 'ADMIN' }, new Date())}`
    const product = await makeProduct()
    await makeColorway({ productId: product.id })
    expect(await total()).toBe(1)

    await makeColorway()
    expect(await total()).toBe(1)

    await request(app)
      .patch(`/api/v1/admin/products/${product.id}`)
      .set('Authorization', auth)
      .send({ version: 0, name: 'Tên mới' })
      .expect(200)
    expect(await total()).toBe(2)
  })

  it('NFR-14: made-up query strings do not miss on routes that take none', async () => {
    const product = await makeProduct()
    await makeColorway({ productId: product.id })
    for (const path of ['/categories', '/sports', `/products/${product.slug}`]) {
      await request(app).get(`/api/v1${path}`).expect(200)
    }
    const hits = await cacheHits()

    for (const path of ['/categories', '/sports', `/products/${product.slug}`]) {
      await request(app).get(`/api/v1${path}?x=1`).expect(200)
    }

    expect((await cacheHits()) - hits).toBe(3)
  })

  it('NFR-14: requests that miss together read the database once', async () => {
    await makeColorway()
    const read = vi.spyOn(productService, 'listProducts')

    const responses = await Promise.all(
      Array.from({ length: 10 }, () => request(app).get('/api/v1/products')),
    )

    expect(responses.map((res) => res.body.meta.total)).toEqual(Array(10).fill(1))
    expect(read).toHaveBeenCalledTimes(1)
  })

  it('NFR-14: a cache that is down is a miss, never an error', async () => {
    const down = createCatalogCache('redis://127.0.0.1:1')

    const entry = await down.open('/api/v1/products')
    await entry.save('{}')
    await down.invalidate()
    await down.close()

    expect(entry.body).toBeNull()
  })
})
