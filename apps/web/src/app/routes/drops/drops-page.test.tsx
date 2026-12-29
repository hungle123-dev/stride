import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ProductDetail } from '@/features/catalog/api/products-api.ts'
import type { DropList } from '@/features/drops/api/drops-api.ts'
import { setSession } from '@/lib/api-client.ts'
import { browser } from '@/lib/browser.ts'
import { json, problem } from '@/testing/mocks/fake-http.ts'
import { fakeStore, sampleAddress, sampleOrder } from '@/testing/mocks/fake-store.ts'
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

const PRODUCT: ProductDetail = {
  slug: 'pace-run',
  name: 'Pace Run',
  description: 'Giày chạy',
  gender: 'MEN',
  categoryPath: [],
  sports: [],
  colorways: [
    {
      styleCode: 'ST-1',
      name: 'Đen',
      colors: ['BLACK'],
      price: 900_000,
      salePrice: null,
      discountPercent: null,
      badges: [],
      isSoldOut: false,
      hasDrop: true,
      images: [{ url: 'https://x.test/den.png', alt: 'Pace Run màu đen' }],
      sizes: [{ skuId: 's1', size: '42', stockStatus: 'IN_STOCK' }],
    },
  ],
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

describe('buying at a drop', () => {
  it('FR-DROP-03: buys one pair with the chosen size and goes to VNPay', async () => {
    const assign = vi.spyOn(browser, 'assign').mockImplementation(() => {})
    const order = sampleOrder(1)
    const store = fakeStore({
      addresses: [sampleAddress(1, { isDefault: true })],
      routes: { '/products/pace-run': PRODUCT },
      override: ({ method, path }) => {
        if (path === '/drops') return json(list(at(-1)))
        if (path === '/drops/d1/orders' && method === 'POST')
          return json({ ...order, paymentUrl: 'https://pay.example/1' })
        return undefined
      },
    })
    renderApp('/san-pham/pace-run?mau=ST-1')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('radio', { name: '42' }))
    await ui.click(screen.getByRole('button', { name: 'Mua ngay' }))

    await vi.waitFor(() => expect(assign).toHaveBeenCalledWith('https://pay.example/1'))
    expect(store.writes().at(-1)?.body).toMatchObject({ skuId: 's1', expectedTotal: 900_000 })
    expect(
      screen.queryByRole('button', { name: /Thêm vào giỏ|Chọn size$/ }),
    ).not.toBeInTheDocument()
  })

  it('FR-DROP-03: keeps the error when the size sells out while the request is in flight', async () => {
    let soldOut = false
    fakeStore({
      addresses: [sampleAddress(1, { isDefault: true })],
      routes: { '/products/pace-run': PRODUCT },
      override: ({ method, path }) => {
        if (path === '/drops') {
          const drops = list(at(-1))
          if (soldOut) drops.data[0]!.sizes[0]!.available = false
          return json(drops)
        }
        if (path === '/drops/d1/orders' && method === 'POST') {
          soldOut = true
          return problem(409, 'OUT_OF_STOCK')
        }
        return undefined
      },
    })
    renderApp('/san-pham/pace-run?mau=ST-1')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('radio', { name: '42' }))
    await ui.click(screen.getByRole('button', { name: 'Mua ngay' }))

    expect(await screen.findByText(/Tạm hết\./)).toBeInTheDocument()
    expect(screen.getByText(/Size này vừa hết\./)).toBeInTheDocument()
  })

  it('FR-DROP-04: asks again when an upcoming drop opens', async () => {
    let calls = 0
    fakeStore({
      override: ({ path }) => {
        if (path !== '/drops') return undefined
        calls++
        return json(list(new Date(Date.now() + 500).toISOString()))
      },
    })

    renderApp('/mo-ban')

    await screen.findByRole('link', { name: /Pace Run/ })
    await vi.waitFor(() => expect(calls).toBeGreaterThan(1), { timeout: 3000 })
  })
})
