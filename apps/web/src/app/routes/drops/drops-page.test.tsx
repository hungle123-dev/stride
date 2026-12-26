import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DropList } from '@/features/drops/api/drops-api.ts'
import { setSession } from '@/lib/api-client.ts'
import { json } from '@/testing/mocks/fake-http.ts'
import { fakeStore } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const HOUR = 3_600_000
const at = (hours: number) => new Date(Date.now() + hours * HOUR).toISOString()

function list(opensAt: string): DropList {
  return {
    now: at(0),
    shippingOptions: [{ method: 'STANDARD', fee: 0, minDays: 2, maxDays: 4 }],
    data: [
      {
        id: 'd1',
        opensAt,
        endsAt: at(48),
        product: { name: 'Pace Run', slug: 'pace-run' },
        colorway: { name: 'Đen', styleCode: 'ST-1', price: 900_000, salePrice: null, image: null },
        sizes: [{ skuId: 's1', size: '42', available: true }],
      },
    ],
  }
}

describe('drops page', () => {
  it('FR-DROP-04: lists upcoming drops with a countdown from server time', async () => {
    fakeStore({ override: ({ path }) => (path === '/drops' ? json(list(at(25))) : undefined) })

    renderApp('/mo-ban')

    expect(await screen.findByText(/Mở bán sau 1 ngày/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Pace Run/ })).toHaveAttribute(
      'href',
      '/san-pham/pace-run?mau=ST-1',
    )
  })
})
