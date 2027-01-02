import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { seedAccounts, seedUsers } from '../../../prisma/seed/accounts.ts'
import { PRODUCT_LINES } from '../../../prisma/seed/catalog-data.ts'
import { buildCatalog, seedCatalog } from '../../../prisma/seed/catalog.ts'
import { EXTRA_PRODUCT_LINES } from '../../../prisma/seed/extra-product-lines.ts'
import { mayWriteCatalog } from '../../../prisma/seed/guard.ts'
import { PRODUCT_COPY } from '../../../prisma/seed/product-copy.ts'
import { verifyPassword } from '../../../src/modules/account/infra/password.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { resetDatabase } from '../../support/database.ts'

beforeEach(resetDatabase)
afterAll(async () => {
  await prisma.$disconnect()
})

/** Băm toàn bộ nội dung các bảng danh mục, để so sánh hai lần chạy. */
async function fingerprint(): Promise<string> {
  const [row] = await prisma.$queryRaw<{ value: string }[]>`
    SELECT concat_ws('|',
      (SELECT md5(string_agg(t::text, ',' ORDER BY t.id)) FROM categories t),
      (SELECT md5(string_agg(t::text, ',' ORDER BY t.id)) FROM sports t),
      (SELECT md5(string_agg(t::text, ',' ORDER BY t.id)) FROM products t),
      (SELECT md5(string_agg(t::text, ',' ORDER BY t.product_id, t.sport_id)) FROM product_sports t),
      (SELECT md5(string_agg(t::text, ',' ORDER BY t.id)) FROM colorways t),
      (SELECT md5(string_agg(t::text, ',' ORDER BY t.id)) FROM product_images t),
      (SELECT md5(string_agg(t::text, ',' ORDER BY t.id)) FROM skus t)
    ) AS value`
  return row!.value
}

describe('seedCatalog', () => {
  it('INF-09: gives identical data when run twice in a row', async () => {
    await seedCatalog(prisma, 'default')
    const first = await fingerprint()

    await seedCatalog(prisma, 'default')

    expect(await fingerprint()).toBe(first)
  })

  it('INF-09: restores rows changed after seeding', async () => {
    await seedCatalog(prisma, 'default')
    const seeded = await fingerprint()
    await prisma.sku.updateMany({ data: { stock: 0 } })

    await seedCatalog(prisma, 'default')

    expect(await fingerprint()).toBe(seeded)
  })

  it('INF-26: in production never overwrites a catalog that is already there', async () => {
    const production = { NODE_ENV: 'production' }
    expect(await mayWriteCatalog(prisma, production)).toBe(true)

    await seedCatalog(prisma, 'default')

    expect(await mayWriteCatalog(prisma, production)).toBe(false)
    expect(await mayWriteCatalog(prisma, { ...production, SEED_FORCE: '1' })).toBe(true)
    expect(await mayWriteCatalog(prisma, {})).toBe(true)
  })

  it('INF-09: writes the documented volume and edge cases', async () => {
    const rows = await seedCatalog(prisma, 'default')

    expect(await prisma.category.count()).toBe(rows.categories.length)
    expect(await prisma.sport.count()).toBe(6)
    expect(await prisma.product.count()).toBeGreaterThanOrEqual(50)
    expect(await prisma.colorway.count()).toBeGreaterThanOrEqual(150)
    expect(await prisma.colorway.count({ where: { salePrice: { not: null } } })).toBeGreaterThan(0)
    expect(await prisma.colorway.count({ where: { isActive: false } })).toBeGreaterThan(0)
    expect(await prisma.sku.count({ where: { stock: 0 } })).toBeGreaterThan(0)
  })
})

describe('buildCatalog', () => {
  it('INF-09: is deterministic', () => {
    expect(buildCatalog('default')).toEqual(buildCatalog('default'))
  })

  it('SRCH-09: gives every product its own slug, and every colorway its own code and a real photo', () => {
    const { products, colorways, images } = buildCatalog('default')

    expect(products).toHaveLength(118)
    expect(new Set(products.map((p) => p['slug'])).size).toBe(products.length)
    expect(new Set(colorways.map((c) => c['style_code'])).size).toBe(colorways.length)
    const photos = new URL('../../../../web/public', import.meta.url)
    expect(images.filter((i) => !existsSync(`${fileURLToPath(photos)}${i['url']}`))).toEqual([])
  })

  it('SRCH-01: describes every product by its use and material, in words of its own', () => {
    const names = new Set([...PRODUCT_LINES, ...EXTRA_PRODUCT_LINES].map((line) => line.name))
    // Lời thừa là tên gõ sai hay hàng đã bỏ
    expect(Object.keys(PRODUCT_COPY).toSorted()).toEqual([...names].toSorted())

    const described = new Map(
      buildCatalog('default').products.map((p) => [p['name'], String(p['description'])]),
    )
    for (const text of described.values()) {
      expect(text).toMatch(/^.{40,}\nHợp với: .{15,}\nChất liệu: .{10,}$/)
    }
    expect(new Set(described.values()).size).toBe(names.size)
  })

  it('BR-02: keeps every sale price below its price', () => {
    for (const colorway of buildCatalog('default').colorways) {
      if (colorway['sale_price'] === null) continue
      expect(colorway['sale_price']).toBeLessThan(colorway['price'] as number)
    }
  })
})

describe('seedUsers', () => {
  const accounts = seedAccounts({
    SEED_ADMIN_PASSWORD: 'Admin-pw-1',
    SEED_CUSTOMER_PASSWORD: 'Cust-pw-1',
  })

  it('AUTH-01: creates the admin and customer accounts with hashed passwords', async () => {
    await seedUsers(prisma, accounts)

    const users = await prisma.user.findMany({ orderBy: { email: 'asc' } })
    expect(users.map((u) => [u.email, u.role])).toEqual([
      ['admin@stride.local', 'ADMIN'],
      ['customer@stride.local', 'CUSTOMER'],
    ])
    expect(await verifyPassword(users[0]!.passwordHash, 'Admin-pw-1')).toBe(true)
  })

  it('AUTH-01: keeps the same data when run twice, and rehashes only a changed password', async () => {
    await seedUsers(prisma, accounts)
    const first = await prisma.user.findMany({ orderBy: { email: 'asc' } })
    await seedUsers(prisma, accounts)
    const second = await prisma.user.findMany({ orderBy: { email: 'asc' } })
    expect(second.map((u) => [u.id, u.passwordHash])).toEqual(
      first.map((u) => [u.id, u.passwordHash]),
    )

    const changed = seedAccounts({
      SEED_ADMIN_PASSWORD: 'Admin-pw-2',
      SEED_CUSTOMER_PASSWORD: 'Cust-pw-1',
    })
    await seedUsers(prisma, changed)
    const admin = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@stride.local' } })
    expect(await verifyPassword(admin.passwordHash, 'Admin-pw-2')).toBe(true)
  })

  it('AUTH-01: fails clearly when a seed password is missing', () => {
    expect(() => seedAccounts({ SEED_ADMIN_PASSWORD: 'x' })).toThrow(/SEED_CUSTOMER_PASSWORD/)
  })

  it('INF-26: seeds only one admin in production, with the sign-up password rule', () => {
    const env = { NODE_ENV: 'production', SEED_ADMIN_EMAIL: 'ops@example.com' }
    expect(seedAccounts({ ...env, SEED_ADMIN_PASSWORD: 'Stride#8' })).toEqual([
      {
        email: 'ops@example.com',
        fullName: 'Quản trị Stride',
        role: 'ADMIN',
        password: 'Stride#8',
      },
    ])
    for (const password of ['Strid#7', 'a'.repeat(73), '12345678']) {
      expect(() => seedAccounts({ ...env, SEED_ADMIN_PASSWORD: password })).toThrow(/8–72/)
    }
    expect(() => seedAccounts({ NODE_ENV: 'production', SEED_ADMIN_PASSWORD: 'Stride#8' })).toThrow(
      /SEED_ADMIN_EMAIL/,
    )
  })
})
