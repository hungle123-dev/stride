import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import {
  closeSalesDays,
  findSalesSince,
} from '../../../src/modules/dashboard/services/daily-sales.service.ts'
import { prisma } from '../../../src/shared/infra/prisma.ts'
import { addDays, vietnamDay } from '../../../src/shared/models/vietnam-day.ts'
import { resetDatabase } from '../../support/database.ts'
import { makeDeliveredOrder } from '../../support/delivered.ts'

beforeEach(resetDatabase)
afterAll(() => prisma.$disconnect())

// Giữa trưa giờ Việt Nam ngày 10/06, để "n ngày trước" không nhảy ngày
const NOW = new Date('2026-06-10T05:00:00Z')
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60_000)
const SINCE = addDays(vietnamDay(NOW), -30)

async function sell() {
  await makeDeliveredOrder({ unitPrice: 500_000, discount: 50_000, deliveredAt: daysAgo(5) })
  await makeDeliveredOrder({ unitPrice: 300_000, deliveredAt: daysAgo(5) })
  await makeDeliveredOrder({ unitPrice: 200_000, deliveredAt: daysAgo(2) })
  await makeDeliveredOrder({ unitPrice: 100_000, deliveredAt: NOW })
}

const nonZero = async () => (await findSalesSince(SINCE)).filter((day) => day.orders > 0)

describe('daily sales', () => {
  it('FR-ADM-08: the stored days give the same numbers as counting live', async () => {
    await sell()
    const live = await nonZero()

    const closed = await closeSalesDays(NOW)

    // Từ ngày bán đầu tiên tới hôm qua, kể cả ngày không bán gì
    expect(closed).toBe(5)
    expect(await prisma.dailySales.count()).toBe(5)
    expect(await nonZero()).toEqual(live)
    expect(live.map((day) => day.revenue)).toEqual([750_000, 200_000, 100_000])
  })

  it('FR-ADM-08: closing twice adds nothing, and today is never closed', async () => {
    await sell()

    await closeSalesDays(NOW)

    expect(await closeSalesDays(NOW)).toBe(0)
    const stored = await prisma.dailySales.findMany({ orderBy: { day: 'desc' }, take: 1 })
    expect(stored[0]?.day.toISOString().slice(0, 10)).toBe(addDays(vietnamDay(NOW), -1))
  })

  it('FR-ADM-08: yesterday stays open for ten minutes after midnight', async () => {
    await makeDeliveredOrder({ deliveredAt: daysAgo(1) })
    const fivePastMidnight = new Date('2026-06-09T17:05:00Z')

    expect(await closeSalesDays(fivePastMidnight)).toBe(0)
    expect(await closeSalesDays(new Date('2026-06-09T17:11:00Z'))).toBe(1)
  })
})
