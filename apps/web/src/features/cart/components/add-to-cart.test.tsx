import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ProductDetail } from '@/features/catalog/index.ts'
import { setSession } from '@/lib/api-client.ts'
import { problem } from '@/testing/mocks/fake-http.ts'
import { fakeStore, type FakeSku } from '@/testing/mocks/fake-store.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const PRODUCT: ProductDetail = {
  slug: 'stride-pace-men',
  name: 'Stride Pace',
  description: null,
  gender: 'MEN',
  categoryPath: [{ name: 'Giày', slug: 'giay' }],
  sports: [],
  colorways: [
    {
      styleCode: 'SP-001',
      name: 'Đen',
      colors: ['BLACK'],
      price: 3_290_000,
      salePrice: null,
      discountPercent: null,
      badges: [],
      isSoldOut: false,
      images: [],
      sizes: [
        { skuId: 'k42', size: '42', stockStatus: 'IN_STOCK' },
        { skuId: 'k43', size: '43', stockStatus: 'IN_STOCK' },
      ],
    },
  ],
}

const SKU_42: FakeSku = {
  skuId: 'k42',
  size: '42',
  productName: 'Stride Pace',
  productSlug: 'stride-pace-men',
  colorwayName: 'Đen',
  styleCode: 'SP-001',
  unitPrice: 3_290_000,
  maxQuantity: 5,
}

function setup(options: Parameters<typeof fakeStore>[0] = {}, url = '/san-pham/stride-pace-men') {
  const store = fakeStore({
    skus: [SKU_42],
    routes: { '/products/stride-pace-men': PRODUCT },
    ...options,
  })
  return { ...renderApp(url), store, user: userEvent.setup() }
}

const main = () => within(screen.getByRole('main'))
const toasts = () => within(screen.getByRole('region', { name: 'Thông báo' }))
const puts = (store: ReturnType<typeof fakeStore>) =>
  store.writes().filter((request) => request.method === 'PUT')

async function addSize(user: ReturnType<typeof userEvent.setup>, size: string) {
  await main().findByRole('heading', { name: 'Stride Pace' })
  // Vùng thông báo tải riêng
  await screen.findByRole('region', { name: 'Thông báo' })
  await user.click(main().getByRole('radio', { name: size }))
  const button = main().getByRole('button', { name: 'Thêm vào giỏ' })
  await vi.waitFor(() => expect(button).toBeEnabled())
  await user.click(button)
}

describe('Add to cart', () => {
  it('FR-CART-02: adds one unit and updates the count in the header', async () => {
    const { user, store } = setup()

    await addSize(user, '42')

    expect(await toasts().findByText('Đã thêm vào giỏ')).toBeInTheDocument()
    expect(puts(store)).toEqual([{ method: 'PUT', path: '/cart/items/k42', body: { quantity: 1 } }])
    expect(screen.getByRole('link', { name: 'Giỏ hàng: 1 món' })).toHaveAttribute(
      'href',
      '/gio-hang',
    )
  })

  it('FR-CART-02: adds to the quantity already in the cart', async () => {
    const { user, store } = setup({ cart: { k42: 2 } })
    expect(await screen.findByRole('link', { name: 'Giỏ hàng: 2 món' })).toBeInTheDocument()

    await addSize(user, '42')

    expect(await toasts().findByText('Đã thêm vào giỏ')).toBeInTheDocument()
    expect(puts(store)[0]?.body).toEqual({ quantity: 3 })
  })

  it('FR-CART-02 (UX-02): the toast names the item and leads to the cart', async () => {
    const { user, router } = setup({ signedIn: false })

    await addSize(user, '42')

    expect(toasts().getByText('Đen · Size 42')).toBeInTheDocument()
    await user.click(toasts().getByRole('link', { name: 'Xem giỏ hàng' }))
    expect(router.state.location.pathname).toBe('/gio-hang')
  })

  it('BR-10: stops at five of one size without calling the API', async () => {
    const { user, store } = setup({ cart: { k42: 5 } })

    await addSize(user, '42')

    expect(toasts().getByText(/mức tối đa cho mỗi size/)).toBeInTheDocument()
    expect(puts(store)).toEqual([])
  })

  it('FR-CART-02: asks for a size first', async () => {
    const { user, store } = setup()
    await main().findByRole('heading', { name: 'Stride Pace' })
    const button = main().getByRole('button', { name: 'Thêm vào giỏ' })
    await vi.waitFor(() => expect(button).toBeEnabled())

    await user.click(button)

    expect(main().getByText('Hãy chọn size trước khi thêm vào giỏ.')).toBeInTheDocument()
    expect(main().getByRole('radio', { name: '42' })).toHaveFocus()
    expect(puts(store)).toEqual([])

    await user.click(main().getByRole('radio', { name: '42' }))
    expect(main().queryByText(/Hãy chọn size/)).not.toBeInTheDocument()
  })

  it('FR-CART-03: explains when stock is short or the cart is full', async () => {
    const { user } = setup({
      override: ({ method, path }) => {
        if (method !== 'PUT') return undefined
        return path.endsWith('k42')
          ? problem(409, 'INSUFFICIENT_STOCK', [{ skuId: 'k42', maxQuantity: 1 }])
          : problem(422, 'CART_FULL')
      },
    })

    await addSize(user, '42')
    expect(await toasts().findByText('Size này chỉ còn đặt được 1 sản phẩm.')).toBeInTheDocument()

    await addSize(user, '43')
    expect(await toasts().findByText(/Giỏ đã đủ 20 sản phẩm/)).toBeInTheDocument()
  })

  it('WEB-12 (US-12): a signed-out shopper adds to the guest cart without signing in', async () => {
    const { user, router, store } = setup({ signedIn: false })

    await addSize(user, '42')
    await addSize(user, '42')

    expect(await toasts().findByText('Đã thêm vào giỏ')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/san-pham/stride-pace-men')
    expect(screen.getByRole('link', { name: 'Giỏ hàng: 2 món' })).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('stride.guest-cart.v1') ?? '[]')).toEqual([
      { skuId: 'k42', quantity: 2 },
    ])
    expect(store.writes()).toEqual([])
  })

  it('WEB-12, BR-10: the guest cart also stops at five of one size', async () => {
    localStorage.setItem('stride.guest-cart.v1', JSON.stringify([{ skuId: 'k42', quantity: 5 }]))
    const { user } = setup({ signedIn: false })

    await addSize(user, '42')

    expect(toasts().getByText(/mức tối đa cho mỗi size/)).toBeInTheDocument()
  })
})
