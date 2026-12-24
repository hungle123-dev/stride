import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { problem } from '@/testing/mocks/fake-http.ts'
import { fakeStore, type FakeSku } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'
import { readGuestCart } from './guest-cart.ts'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const KEY = 'stride.guest-cart.v1'
const sku = (skuId: string): FakeSku => ({
  skuId,
  size: '42',
  productName: 'Stride Pace',
  productSlug: 'stride-pace-men',
  colorwayName: 'Đen',
  styleCode: 'SP-001',
  unitPrice: 3_290_000,
  maxQuantity: 5,
})
const guestCart = (lines: unknown) => localStorage.setItem(KEY, JSON.stringify(lines))
const merges = (store: ReturnType<typeof fakeStore>) =>
  store.writes().filter((request) => request.path === '/cart/merge')

describe('Guest cart merge (WEB-12)', () => {
  it('FR-CART-06: merges once after sign-in, then forgets the guest cart', async () => {
    guestCart([
      { skuId: 'a', quantity: 2 },
      { skuId: 'b', quantity: 1 },
    ])
    const store = fakeStore({ skus: [sku('a'), sku('b')], cart: { a: 1 } })
    renderApp('/gio-hang')

    expect(await screen.findByRole('link', { name: 'Giỏ hàng: 4 món' })).toBeInTheDocument()
    expect(merges(store)).toEqual([
      {
        method: 'POST',
        path: '/cart/merge',
        body: {
          items: [
            { skuId: 'a', quantity: 2 },
            { skuId: 'b', quantity: 1 },
          ],
        },
      },
    ])
    expect(localStorage.getItem(KEY)).toBeNull()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('FR-CART-06: tells the shopper when part of the guest cart did not fit', async () => {
    guestCart([{ skuId: 'a', quantity: 3 }])
    fakeStore({ skus: [sku('a')], cart: { a: 4 } })
    renderApp('/gio-hang')

    expect(await screen.findByRole('status')).toHaveTextContent('không thêm được đủ số lượng')
  })

  it('FR-CART-06: keeps the guest cart when the merge fails, to merge again later', async () => {
    guestCart([{ skuId: 'a', quantity: 1 }])
    fakeStore({
      skus: [sku('a')],
      override: ({ path }) => (path === '/cart/merge' ? problem(500, 'INTERNAL_ERROR') : undefined),
    })
    renderApp('/gio-hang')

    expect(await screen.findByRole('alert')).toBeInTheDocument()
    expect(readGuestCart()).toEqual([{ skuId: 'a', quantity: 1 }])
  })

  it('WEB-12: treats a damaged guest cart as empty', () => {
    localStorage.setItem(KEY, '{not json')
    expect(readGuestCart()).toEqual([])
    guestCart([{ skuId: 'a', quantity: 1 }, { skuId: 7 }, 'x', { skuId: 'b', quantity: 9 }])
    expect(readGuestCart()).toEqual([{ skuId: 'a', quantity: 1 }])
  })
})
