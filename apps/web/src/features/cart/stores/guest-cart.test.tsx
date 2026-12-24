import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
          mergeId: expect.any(String),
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

  it('FR-CART-06: sends the same mergeId when a failed merge is tried again', async () => {
    guestCart([{ skuId: 'a', quantity: 1 }])
    const store = fakeStore({
      skus: [sku('a')],
      override: ({ path }) => (path === '/cart/merge' ? problem(500, 'INTERNAL_ERROR') : undefined),
    })
    const first = renderApp('/gio-hang')
    await screen.findByRole('alert')
    first.unmount()
    renderApp('/gio-hang')
    await screen.findByRole('alert')

    const ids = merges(store).map((request) => (request.body as { mergeId: string }).mergeId)
    expect(ids.length).toBeGreaterThan(1)
    expect(ids[0]).toEqual(expect.any(String))
    expect(new Set(ids).size).toBe(1)
  })

  it('FR-CART-06: drops a guest cart the server rejects instead of failing forever', async () => {
    guestCart([{ skuId: 'a', quantity: 1 }])
    fakeStore({
      skus: [sku('a')],
      cart: { a: 2 },
      override: ({ path }) =>
        path === '/cart/merge' ? problem(400, 'VALIDATION_ERROR') : undefined,
    })
    renderApp('/gio-hang')

    expect(await screen.findByRole('link', { name: 'Giỏ hàng: 2 món' })).toBeInTheDocument()
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it('FR-CART-06: keeps the merge message across pages until it is closed', async () => {
    guestCart([{ skuId: 'a', quantity: 3 }])
    fakeStore({ skus: [sku('a')], cart: { a: 4 } })
    const { router } = renderApp('/gio-hang')
    await screen.findByText(/không thêm được đủ số lượng/)

    await router.navigate('/thanh-toan')
    await screen.findByRole('heading', { name: 'Thanh toán' })
    await router.navigate('/gio-hang')
    // Trang thanh toán cũng có thông báo này: chờ sang hẳn giỏ, kẻo bấm nhầm nút của trang sắp đóng
    await screen.findByRole('heading', { name: /^Giỏ hàng \(/ })

    expect(await screen.findByText(/không thêm được đủ số lượng/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Đóng thông báo' }))
    // TanStack Query báo thay đổi cho component ở nhịp sau, nên phải chờ
    await waitFor(() =>
      expect(screen.queryByText(/không thêm được đủ số lượng/)).not.toBeInTheDocument(),
    )
  })

  it('BR-10: ignores guest lines with an impossible quantity', () => {
    guestCart([0, -1, 6, 2].map((quantity) => ({ skuId: `q${quantity}`, quantity })))
    expect(readGuestCart()).toEqual([{ skuId: 'q2', quantity: 2 }])
  })

  it('WEB-12: treats a damaged guest cart as empty', () => {
    localStorage.setItem(KEY, '{not json')
    expect(readGuestCart()).toEqual([])
    guestCart([{ skuId: 'a', quantity: 1 }, { skuId: 7 }, 'x'])
    expect(readGuestCart()).toEqual([{ skuId: 'a', quantity: 1 }])
  })
})
