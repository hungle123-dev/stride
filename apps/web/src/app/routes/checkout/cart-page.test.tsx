import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { setSession } from '@/lib/api-client.ts'
import { problem } from '@/testing/mocks/fake-http.ts'
import { fakeStore, type FakeSku } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'
import { formatVnd } from '@/utils/format-vnd.ts'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const sku = (skuId: string, extra: Partial<FakeSku> = {}): FakeSku => ({
  skuId,
  size: '42',
  productName: `Giày ${skuId}`,
  productSlug: `giay-${skuId}`,
  colorwayName: 'Đen',
  styleCode: `ST-${skuId}`,
  unitPrice: 800_000,
  maxQuantity: 5,
  ...extra,
})

function setup(options: Parameters<typeof fakeStore>[0] = {}) {
  const store = fakeStore(options)
  return { ...renderApp('/gio-hang'), store, user: userEvent.setup() }
}

const main = () => within(screen.getByRole('main'))
const lines = async () => within(await main().findByRole('list', { name: 'Sản phẩm trong giỏ' }))
const summary = () => within(main().getByRole('complementary', { name: 'Tóm tắt đơn' }))
const amount = (label: string) => summary().getByText(label).nextElementSibling?.textContent

describe('CartPage', () => {
  it('FR-CART-04: lists the lines with the totals computed by the API', async () => {
    setup({ skus: [sku('a'), sku('b', { size: '43' })], cart: { a: 1, b: 1 } })

    expect((await lines()).getAllByRole('listitem')).toHaveLength(2)
    expect(main().getByRole('link', { name: 'Giày a' })).toHaveAttribute(
      'href',
      '/san-pham/giay-a?mau=ST-a',
    )
    expect(amount('Tạm tính')).toBe(formatVnd(1_600_000))
    expect(amount('Phí giao hàng')).toBe(formatVnd(30_000))
    expect(amount('Tổng')).toBe(formatVnd(1_630_000))
    expect(main().getByRole('link', { name: /^Thanh toán/ })).toHaveAttribute('href', '/thanh-toan')
  })

  it('FR-CART-02: changes a quantity and shows the new totals', async () => {
    const { user, store } = setup({ skus: [sku('a')], cart: { a: 2 } })

    await user.click((await lines()).getByRole('button', { name: 'Thêm Giày a Đen, size 42' }))

    await vi.waitFor(() => expect(amount('Tổng')).toBe(formatVnd(2_400_000)))
    expect(amount('Phí giao hàng')).toBe('Miễn phí')
    expect(store.writes()).toEqual([
      { method: 'PUT', path: '/cart/items/a', body: { quantity: 3 } },
    ])
  })

  it('FR-CART-03: offers no more than the quantity still available', async () => {
    setup({ skus: [sku('a', { maxQuantity: 2 })], cart: { a: 2 } })

    expect((await lines()).getByRole('button', { name: /^Thêm / })).toBeDisabled()
    expect((await lines()).getByRole('button', { name: /^Bớt / })).toBeEnabled()
  })

  it('FR-CART-02: shows a refused change next to its line', async () => {
    const { user } = setup({
      skus: [sku('a')],
      cart: { a: 1 },
      override: ({ method }) =>
        method === 'PUT'
          ? problem(409, 'INSUFFICIENT_STOCK', [{ skuId: 'a', maxQuantity: 2 }])
          : undefined,
    })

    await user.click((await lines()).getByRole('button', { name: /^Thêm / }))

    expect(await main().findByRole('alert')).toHaveTextContent('chỉ còn đặt được 2')
  })

  it('FR-CART-04: warns about lines that cannot be ordered and blocks checkout', async () => {
    setup({
      skus: [
        sku('a', { unavailable: true }),
        sku('b', { maxQuantity: 0 }),
        sku('c', { maxQuantity: 1 }),
      ],
      cart: { a: 1, b: 1, c: 2 },
    })

    const list = await lines()
    expect(list.getByText(/đã ngừng bán/)).toBeInTheDocument()
    expect(list.getByText(/đã hết hàng/)).toBeInTheDocument()
    expect(list.getByText('Chỉ còn đặt được 1. Hãy giảm số lượng.')).toBeInTheDocument()
    // Chỉ dòng còn đặt được mới đổi số lượng; hai dòng kia chỉ xoá được
    expect(list.getAllByRole('button', { name: /^Bớt / })).toHaveLength(1)
    expect(list.getAllByRole('button', { name: /^Xoá / })).toHaveLength(2)
    expect(main().getByRole('button', { name: 'Thanh toán' })).toBeDisabled()
  })

  it('FR-CART-05: removes one line, then clears the cart after confirming', async () => {
    const { user, store } = setup({ skus: [sku('a'), sku('b')], cart: { a: 1, b: 1 } })

    await user.click((await lines()).getByRole('button', { name: 'Xoá Giày a Đen, size 42' }))
    await vi.waitFor(async () => expect((await lines()).getAllByRole('listitem')).toHaveLength(1))
    await user.click(main().getByRole('button', { name: 'Xoá cả giỏ' }))
    await user.click(screen.getByRole('button', { name: 'Xoá hết' }))

    expect(await main().findByText('Giỏ hàng của bạn đang trống.')).toBeInTheDocument()
    expect(store.writes().map(({ method, path }) => `${method} ${path}`)).toEqual([
      'DELETE /cart/items/a',
      'DELETE /cart',
    ])
  })

  it('FR-CART-05: keeps the cart when clearing is not confirmed', async () => {
    const { user, store } = setup({ skus: [sku('a')], cart: { a: 1 } })

    await user.click(await main().findByRole('button', { name: 'Xoá cả giỏ' }))
    await user.click(screen.getByRole('button', { name: 'Giữ lại' }))

    expect(screen.queryByRole('dialog', { name: /Xoá cả giỏ/ })).not.toBeInTheDocument()

    expect(store.writes()).toEqual([])
  })

  it('FR-CART-05 (UX-02): a removed line comes back with its quantity on undo', async () => {
    const { user, store } = setup({ skus: [sku('a'), sku('b')], cart: { a: 1, b: 1 } })

    await user.click(await main().findByRole('button', { name: 'Xoá Giày a Đen, size 42' }))
    await vi.waitFor(async () => expect((await lines()).getAllByRole('listitem')).toHaveLength(1))
    await user.click(await screen.findByRole('button', { name: 'Hoàn tác' }))

    await vi.waitFor(async () => expect((await lines()).getAllByRole('listitem')).toHaveLength(2))
    expect(store.writes().at(-1)).toMatchObject({ method: 'PUT', body: { quantity: 1 } })
  })

  describe('signed out', () => {
    const guestCart = (saved: { skuId: string; quantity: number }[]) =>
      localStorage.setItem('stride.guest-cart.v1', JSON.stringify(saved))

    it('FR-CART-07: shows the guest cart and lets the shopper change it', async () => {
      guestCart([
        { skuId: 'a', quantity: 1 },
        { skuId: 'b', quantity: 1 },
      ])
      const { user, router, store } = setup({ signedIn: false, skus: [sku('a'), sku('b')] })

      await user.click((await lines()).getByRole('button', { name: 'Thêm Giày a Đen, size 42' }))
      await vi.waitFor(() => expect(amount('Tạm tính')).toBe(formatVnd(2_400_000)))
      await user.click((await lines()).getByRole('button', { name: 'Xoá Giày b Đen, size 42' }))
      await vi.waitFor(() => expect(amount('Tạm tính')).toBe(formatVnd(1_600_000)))

      expect(router.state.location.pathname).toBe('/gio-hang')
      expect(screen.getByRole('link', { name: 'Giỏ hàng: 2 món' })).toBeInTheDocument()
      expect(store.writes().every(({ path }) => path === '/cart/preview')).toBe(true)
    })

    it('FR-CART-07: asks to sign in only at checkout, then comes back to it', async () => {
      guestCart([{ skuId: 'a', quantity: 1 }])
      const { user, router } = setup({ signedIn: false, skus: [sku('a')] })

      await user.click(await main().findByRole('link', { name: /^Thanh toán/ }))

      await vi.waitFor(() => expect(router.state.location.pathname).toBe('/dang-nhap'))
      expect(router.state.location.search).toBe(`?tiep=${encodeURIComponent('/thanh-toan')}`)
    })

    it('FR-CART-07: forgets products the shop no longer has', async () => {
      guestCart([{ skuId: 'gone', quantity: 1 }])
      setup({ signedIn: false })

      expect(await main().findByText('Giỏ hàng của bạn đang trống.')).toBeInTheDocument()
      expect(localStorage.getItem('stride.guest-cart.v1')).toBeNull()
    })
  })
})
