import { describe, expect, it } from 'vitest'
import { toPublicUser } from '../../../src/modules/account/models/user.ts'
import { bySkuId } from '../../../src/modules/order/models/lock-order.ts'
import {
  toOrderDetail,
  type OrderDetailSource,
} from '../../../src/modules/order/models/order-detail.ts'
import { durationToMs } from '../../../src/shared/models/duration.ts'
import { pageWindow, toPage } from '../../../src/shared/models/page.ts'
import { RATE_LIMITS, retryAfterSeconds } from '../../../src/shared/models/rate-limit.ts'

describe('page', () => {
  it('FR-CAT-02: page n of size k skips the k × (n − 1) rows before it', () => {
    expect(pageWindow({ page: 1, limit: 24 })).toEqual({ skip: 0, take: 24 })
    expect(pageWindow({ page: 3, limit: 24 })).toEqual({ skip: 48, take: 24 })
  })

  it('FR-CAT-02: counts the last partial page and no page when empty', () => {
    expect(toPage(['a'], { page: 2, limit: 24 }, 25)).toEqual({
      data: ['a'],
      meta: { page: 2, limit: 24, total: 25, totalPages: 2 },
    })
    expect(toPage([], { page: 1, limit: 24 }, 0).meta.totalPages).toBe(0)
    expect(toPage([], { page: 1, limit: 24 }, 48).meta.totalPages).toBe(2)
  })
})

describe('toPublicUser', () => {
  it('FR-AUTH-02: keeps only the public fields, never the password hash', () => {
    const row = {
      id: 'u1',
      email: 'an@example.com',
      fullName: 'Nguyễn An',
      role: 'CUSTOMER',
      passwordHash: '$argon2id$…',
      emailVerifiedAt: null,
    } as const
    expect(toPublicUser(row)).toStrictEqual({
      id: 'u1',
      email: 'an@example.com',
      fullName: 'Nguyễn An',
      role: 'CUSTOMER',
      emailVerified: false,
      permissions: [],
    })
  })
})

describe('toOrderDetail', () => {
  const row: OrderDetailSource = {
    code: 'STR-261223-ABC123',
    status: 'PENDING',
    paymentMethod: 'ONLINE',
    paymentStatus: 'UNPAID',
    shippingMethod: 'STANDARD',
    promoCode: null,
    discount: 0,
    subtotal: 2_000_000,
    shippingFee: 30_000,
    total: 2_030_000,
    note: 'Giao giờ hành chính',
    shipRecipientName: 'Nguyễn An',
    shipPhone: '0901234567',
    shipProvince: 'TP. Hồ Chí Minh',
    shipDistrict: 'Quận 1',
    shipWard: 'Bến Nghé',
    shipStreet: '1 Lê Lợi',
    items: [
      {
        skuId: 'k42',
        sku: { colorway: { product: { slug: 'stride-pace' } } },
        productName: 'Stride Pace',
        colorwayName: 'Đen',
        styleCode: 'SP-001',
        size: '42',
        imageUrl: null,
        unitPrice: 1_000_000,
        quantity: 2,
        lineTotal: 2_000_000,
      },
    ],
    payments: [],
    history: [{ fromStatus: null, toStatus: 'PENDING', reason: null, createdAt: new Date(0) }],
    cancelledAt: null,
    cancelReason: null,
    trackingCode: null,
    carrier: null,
    createdAt: new Date('2026-12-23T10:00:00Z'),
  }

  it('FR-ORD-08: groups the address snapshot, keeps money as VND and sets the payment deadline', () => {
    const detail = toOrderDetail(row, 15 * 60_000)

    expect(detail.shippingAddress).toEqual({
      recipientName: 'Nguyễn An',
      phone: '0901234567',
      province: 'TP. Hồ Chí Minh',
      district: 'Quận 1',
      ward: 'Bến Nghé',
      street: '1 Lê Lợi',
    })
    expect([detail.subtotal, detail.shippingFee, detail.total]).toEqual([
      2_000_000, 30_000, 2_030_000,
    ])
    expect(detail.items[0]).toMatchObject({ unitPrice: 1_000_000, lineTotal: 2_000_000 })
    expect(detail.paymentDueAt).toEqual(new Date('2026-12-23T10:15:00Z'))
    expect(detail).toMatchObject({ code: row.code, note: row.note, history: row.history })
  })

  it('BR-14: a cash order has no payment deadline', () => {
    expect(toOrderDetail({ ...row, paymentMethod: 'COD' }, 15 * 60_000).paymentDueAt).toBeNull()
  })
})

describe('durationToMs', () => {
  it('FR-AUTH-02: rejects anything but digits and one unit', () => {
    for (const bad of ['15', 'm', '15mm', ' 15m', '15m ', '1.5h', '-1d']) {
      expect(() => durationToMs(bad)).toThrow(RangeError)
    }
  })
})

describe('rate limit', () => {
  it('NFR-05: no two actions share a counter', () => {
    const prefixes = Object.values(RATE_LIMITS).map((limit) => limit.prefix)
    expect(new Set(prefixes).size).toBe(prefixes.length)
  })

  it('NFR-05: five tries per 15 minutes, waiting at least one second', () => {
    expect(RATE_LIMITS.login).toMatchObject({ max: 5, windowMs: 900_000 })
    const start = new Date('2026-12-23T10:00:00Z')
    expect(retryAfterSeconds(start, 60_000, new Date('2026-12-23T10:00:59.500Z'))).toBe(1)
    expect(retryAfterSeconds(start, 60_000, new Date('2026-12-23T10:02:00Z'))).toBe(1)
    expect(retryAfterSeconds(start, 60_000, new Date('2026-12-23T10:00:30.200Z'))).toBe(30)
  })
})

describe('bySkuId', () => {
  it('NFR-02: orders SKUs by id, equal ids tie', () => {
    expect(bySkuId({ skuId: 'a' }, { skuId: 'b' })).toBe(-1)
    expect(bySkuId({ skuId: 'b' }, { skuId: 'a' })).toBe(1)
    expect(bySkuId({ skuId: 'a' }, { skuId: 'a' })).toBe(0)
  })
})
