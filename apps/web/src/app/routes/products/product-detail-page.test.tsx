import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ProductDetail } from '@/features/catalog/api/products-api.ts'
import { CATEGORY_TREE, fakeApi, SPORTS } from '@/testing/mocks/fake-api.ts'
import { problem } from '@/testing/mocks/fake-http.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  vi.restoreAllMocks()
})

const PRODUCT: ProductDetail = {
  slug: 'stride-pace-men',
  name: 'Stride Pace',
  description: 'Giày chạy hằng ngày',
  gender: 'MEN',
  categoryPath: [
    { name: 'Giày', slug: 'giay' },
    { name: 'Chạy bộ', slug: 'giay-chay-bo' },
  ],
  sports: [],
  colorways: [
    {
      styleCode: 'SP-001',
      name: 'Đen/Trắng',
      colors: ['BLACK', 'WHITE'],
      price: 3_290_000,
      salePrice: null,
      discountPercent: null,
      badges: [],
      isSoldOut: false,
      hasDrop: false,
      images: [{ url: 'https://x.test/den.png', alt: 'Stride Pace màu đen' }],
      sizes: [
        { skuId: 'k41', size: '41', stockStatus: 'OUT_OF_STOCK' },
        { skuId: 'k42', size: '42', stockStatus: 'LOW_STOCK' },
        { skuId: 'k43', size: '43', stockStatus: 'IN_STOCK' },
      ],
    },
    {
      styleCode: 'SP-002',
      name: 'Đỏ',
      colors: ['RED'],
      price: 3_290_000,
      salePrice: 2_632_000,
      discountPercent: 20,
      badges: ['SALE'],
      isSoldOut: false,
      hasDrop: false,
      images: [{ url: 'https://x.test/do.png', alt: 'Stride Pace màu đỏ' }],
      sizes: [{ skuId: 'r42', size: '42', stockStatus: 'IN_STOCK' }],
    },
  ],
}

function setup(url: string, product: unknown = PRODUCT) {
  const fetch = fakeApi({
    '/categories': { data: CATEGORY_TREE },
    '/sports': { data: SPORTS },
    '/products/stride-pace-men': product,
  })
  return { ...renderApp(url), fetch, user: userEvent.setup() }
}

const main = () => within(screen.getByRole('main'))
// Chỉ đếm request lấy sản phẩm, không đếm request đánh giá (cùng tiền tố, tải riêng)
const productFetches = (fetch: ReturnType<typeof setup>['fetch']) =>
  fetch.mock.calls.filter(([input]) => String(input) === '/api/v1/products/stride-pace-men').length

describe('ProductDetailPage', () => {
  it('FR-CAT-07: shows the chosen colorway, its images and a breadcrumb', async () => {
    setup('/san-pham/stride-pace-men?mau=SP-002')

    expect(await main().findByRole('heading', { name: 'Stride Pace' })).toBeInTheDocument()
    expect(main().getByText('Đỏ', { selector: 'p' })).toBeInTheDocument()
    expect(main().getByRole('img', { name: 'Stride Pace màu đỏ' })).toBeInTheDocument()
    expect(main().getByText('Giảm 20%')).toBeInTheDocument()
    expect(main().getByRole('link', { name: 'Chạy bộ' })).toHaveAttribute(
      'href',
      '/san-pham?category=giay-chay-bo',
    )
  })

  it('FR-CAT-07: changes colorway without reloading the product', async () => {
    const { user, router, fetch } = setup('/san-pham/stride-pace-men')
    await main().findByRole('heading', { name: 'Stride Pace' })
    expect(main().getByRole('img', { name: 'Stride Pace màu đen' })).toBeInTheDocument()

    await user.click(main().getByRole('radio', { name: 'Đỏ' }))

    expect(router.state.location.search).toBe('?mau=SP-002')
    expect(main().getByRole('img', { name: 'Stride Pace màu đỏ' })).toBeInTheDocument()
    expect(main().getByRole('radio', { name: 'Đỏ' })).toBeChecked()
    expect(productFetches(fetch)).toBe(1)
  })

  it('FR-CAT-07: disables sold-out sizes and flags low stock', async () => {
    const { user } = setup('/san-pham/stride-pace-men')
    await main().findByRole('heading', { name: 'Stride Pace' })

    expect(main().getByRole('radio', { name: /^41.*hết hàng/ })).toBeDisabled()
    await user.click(main().getByRole('radio', { name: '42' }))

    expect(main().getByRole('radio', { name: '42' })).toBeChecked()
    expect(main().getByText('Size 42 sắp hết hàng')).toBeInTheDocument()
  })

  it('FR-NTF-05: a size that came back says so and reloads the product', async () => {
    const fetch = fakeApi({
      '/categories': { data: CATEGORY_TREE },
      '/sports': { data: SPORTS },
      '/products/stride-pace-men': PRODUCT,
      '/auth/refresh': {
        accessToken: 't',
        user: {
          id: 'u1',
          email: 'a@b.vn',
          fullName: 'Nguyễn An',
          role: 'CUSTOMER',
          permissions: [],
        },
      },
      '/me/stock-alerts': () => problem(409, 'SIZE_IN_STOCK'),
    })
    renderApp('/san-pham/stride-pace-men')
    const user = userEvent.setup()

    await user.click(await main().findByRole('button', { name: /Báo khi có hàng/ }))
    await user.click(main().getByRole('button', { name: 'Báo khi có hàng' }))

    expect(await main().findByText(/^Size 41 vừa có hàng lại/)).toBeInTheDocument()
    expect(productFetches(fetch)).toBe(2)
  })

  it('NFR-07: keeps the page layout while the product loads', () => {
    setup('/san-pham/stride-pace-men')

    expect(main().getByText('Đang tải sản phẩm…').parentElement).toHaveAttribute(
      'aria-busy',
      'true',
    )
  })

  it('NFR-07: loads the main image first and the others lazily', async () => {
    const [first, ...rest] = PRODUCT.colorways
    const images = [
      { url: 'https://x.test/1.png', alt: 'Ảnh 1' },
      { url: 'https://x.test/2.png', alt: 'Ảnh 2' },
    ]
    const product = { ...PRODUCT, colorways: [{ ...first, images }, ...rest] }
    setup('/san-pham/stride-pace-men', product)

    const mainImage = await main().findByRole('img', { name: 'Ảnh 1' })
    expect(mainImage).toHaveAttribute('fetchpriority', 'high')
    expect(mainImage).not.toHaveAttribute('loading')
    const thumbnail = main().getByRole('button', { name: 'Xem ảnh 2' }).querySelector('img')
    expect(thumbnail).toHaveAttribute('loading', 'lazy')
  })

  it('WEB-03: shows a size guide and an add-to-cart button', async () => {
    const { user } = setup('/san-pham/stride-pace-men')
    await main().findByRole('heading', { name: 'Stride Pace' })

    expect(main().getByRole('button', { name: 'Chọn size' })).toBeInTheDocument()
    await user.click(main().getByText('Bảng size'))
    expect(main().getByRole('columnheader', { name: 'EU' })).toBeVisible()
  })

  it('WEB-03: falls back to the first colorway for an unknown style code', async () => {
    setup('/san-pham/stride-pace-men?mau=KHONG-CO')

    expect(await main().findByRole('img', { name: 'Stride Pace màu đen' })).toBeInTheDocument()
  })

  it('WEB-03: shows the not-found page when the API answers 404', async () => {
    setup('/san-pham/khong-co')

    expect(await main().findByRole('heading', { name: 'Không tìm thấy trang' })).toBeInTheDocument()
  })

  it('WEB-03: goes back to the listing after changing colorway', async () => {
    const { user, router } = setup('/san-pham?gender=MEN')
    await act(() => router.navigate('/san-pham/stride-pace-men'))
    await main().findByRole('heading', { name: 'Stride Pace' })
    await user.click(main().getByRole('radio', { name: 'Đỏ' }))

    await act(() => router.navigate(-1))

    expect(router.state.location.pathname).toBe('/san-pham')
    expect(router.state.location.search).toBe('?gender=MEN')
  })
})

describe('ProductDetailPage, moving between products', () => {
  it('FR-CART-02: does not keep the size picked on another product', async () => {
    const other = {
      ...PRODUCT,
      slug: 'khac',
      name: 'Stride Khác',
      colorways: [
        { ...PRODUCT.colorways[1], sizes: [{ skuId: 'x44', size: '44', stockStatus: 'IN_STOCK' }] },
      ],
    }
    fakeApi({
      '/categories': { data: CATEGORY_TREE },
      '/sports': { data: SPORTS },
      '/products/stride-pace-men': PRODUCT,
      '/products/khac': other,
    })
    const user = userEvent.setup()
    const { router } = renderApp('/san-pham/stride-pace-men')
    await main().findByRole('heading', { name: 'Stride Pace' })
    await router.navigate('/san-pham/khac')
    await user.click(await main().findByRole('radio', { name: '44' }))

    await router.navigate(-1)
    await main().findByRole('heading', { name: 'Stride Pace' })
    await user.click(main().getByRole('button', { name: 'Chọn size' }))

    expect(main().getByText(/Hãy chọn size/)).toBeInTheDocument()
    expect(localStorage.getItem('stride.guest-cart.v1')).toBeNull()
  })
})
