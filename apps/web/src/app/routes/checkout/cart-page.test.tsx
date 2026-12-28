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
    expect(amount('Giao hàng')).toBe('Miễn phí')
    expect(amount('Tổng cộng')).toBe(formatVnd(1_600_000))
    expect(main().getByRole('link', { name: /^Thanh toán/ })).toHaveAttribute('href', '/thanh-toan')
  })

  it('FR-CART-02: changes a quantity and shows the new totals', async () => {
    const { user, store } = setup({ skus: [sku('a')], cart: { a: 2 } })

    await user.click((await lines()).getByRole('button', { name: 'Thêm Giày a Đen, size 42' }))

    await vi.waitFor(() => expect(amount('Tổng cộng')).toBe(formatVnd(2_400_000)))
    expect(amount('Giao hàng')).toBe('Miễn phí')
    expect(store.writes()).toEqual([
      { method: 'PUT', path: '/cart/items/a', body: { quantity: 3 } },
    ])
  })

  it('FR-CART-03: offers no more than the quantity still available', async () => {
    setup({ skus: [sku('a', { maxQuantity: 2 })], cart: { a: 2 } })

    expect((await lines()).getByRole('button', { name: /^Thêm / })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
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
    // Chỉ dòng còn đặt được mới đổi số lượng; dòng nào cũng xoá được
    expect(list.getAllByRole('button', { name: /^Bớt / })).toHaveLength(1)
    expect(list.getAllByRole('button', { name: /^Xoá / })).toHaveLength(3)
    expect(main().getByRole('button', { name: 'Thanh toán' })).toBeDisabled()
  })

  it('FR-CART-05: removes one line, then clears the cart after confirming', async () => {
    const { user, store } = setup({ skus: [sku('a'), sku('b')], cart: { a: 1, b: 1 } })

    await user.click((await lines()).getByRole('button', { name: 'Xoá Giày a Đen, size 42' }))
    await vi.waitFor(async () => expect((await lines()).getAllByRole('listitem')).toHaveLength(1))
    await user.click(main().getByRole('button', { name: 'Xoá cả giỏ' }))
    await user.click(screen.getByRole('button', { name: 'Xoá tất cả' }))

    expect(await main().findByText('Giỏ hàng của bạn đang trống')).toBeInTheDocument()
    expect(store.writes().map(({ method, path }) => `${method} ${path}`)).toEqual([
      'DELETE /cart/items/a',
      'DELETE /cart',
    ])
  })

  it('FR-CART-05: keeps the cart when clearing is not confirmed', async () => {
    const { user, store } = setup({ skus: [sku('a')], cart: { a: 1 } })

    await user.click(await main().findByRole('button', { name: 'Xoá cả giỏ' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Huỷ' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    expect(store.writes()).toEqual([])
  })

  it('FR-CART-07: a signed-out shopper sees and edits the guest cart', async () => {
    localStorage.setItem('stride.guest-cart.v1', JSON.stringify([{ skuId: 'a', quantity: 2 }]))
    const { user, store } = setup({ signedIn: false, skus: [sku('a')] })

    await vi.waitFor(() => expect(amount('Tổng cộng')).toBe(formatVnd(1_600_000)))
    await user.click((await lines()).getByRole('button', { name: /^Bớt / }))

    await vi.waitFor(() => expect(amount('Tổng cộng')).toBe(formatVnd(800_000)))
    expect(store.writes()).toEqual([])
    expect(main().queryByRole('textbox', { name: 'Mã ưu đãi' })).not.toBeInTheDocument()
  })
})

describe('Cart page when clearing fails', () => {
  it('FR-CART-05: says the cart could not be cleared', async () => {
    const { user } = setup({
      skus: [sku('a')],
      cart: { a: 1 },
      override: ({ path, method }) =>
        path === '/cart' && method === 'DELETE' ? problem(500, 'INTERNAL_ERROR') : undefined,
    })

    await user.click(await main().findByRole('button', { name: 'Xoá cả giỏ' }))
    await user.click(screen.getByRole('button', { name: 'Xoá tất cả' }))

    expect(await main().findByRole('alert')).toBeInTheDocument()
  })
})
