import request from 'supertest'
import { beforeEach, describe, expect, it } from 'vitest'
import { createApp } from '../../../src/app.ts'
import { signAccessToken } from '../../../src/shared/infra/tokens.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeOrder, makeUser } from '../../support/factories.ts'

const app = createApp()

beforeEach(resetDatabase)

async function listCodes(query: string) {
  const admin = await makeUser({ role: 'ADMIN' })
  const token = await signAccessToken({ userId: admin.id, role: 'ADMIN' }, new Date())
  const res = await request(app)
    .get(`/api/v1/admin/orders?${query}`)
    .set('Authorization', `Bearer ${token}`)
  return res.body.data.map((order: { code: string }) => order.code)
}

/** Hai đơn: đơn cũ hơn của Đỗ Thị Hằng nhiều tiền hơn đơn mới của Trần Văn Bình. */
async function makeTwoOrders() {
  const make = async (fullName: string, total: number, createdAt: string) => {
    const user = await makeUser({ fullName })
    const data = { userId: user.id, subtotal: total, total, createdAt: new Date(createdAt) }
    return (await makeOrder(data)).code
  }
  const older = await make('Đỗ Thị Hằng', 900_000, '2026-12-01T00:00:00Z')
  const newer = await make('Trần Văn Bình', 500_000, '2026-12-02T00:00:00Z')
  return { older, newer }
}

describe('GET /api/v1/admin/orders', () => {
  it('FR-ADM-09: finds orders by customer name without Vietnamese accents', async () => {
    const { older } = await makeTwoOrders()

    expect(await listCodes('q=do+thi+hang')).toEqual([older])
    expect(await listCodes('q=khong+co+ai')).toEqual([])
  })

  it('FR-ADM-09: sorts by order date or total, newest first by default', async () => {
    const { older, newer } = await makeTwoOrders()

    expect(await listCodes('')).toEqual([newer, older])
    expect(await listCodes('sort=oldest')).toEqual([older, newer])
    expect(await listCodes('sort=total_desc')).toEqual([older, newer])
    expect(await listCodes('sort=total_asc')).toEqual([newer, older])
  })
})
