import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ProductFacets } from '@/features/catalog/api/products-api.ts'
import { CATEGORY_TREE, fakeApi, SPORTS } from '@/testing/mocks/fake-api.ts'
import { renderApp } from '@/testing/render.tsx'
import type { ProductCardData } from '@/types/api.ts'

afterEach(() => {
  vi.restoreAllMocks()
})

const card = (styleCode: string, extra: Partial<ProductCardData> = {}): ProductCardData => ({
  productSlug: `san-pham-${styleCode.toLowerCase()}`,
  styleCode,
  name: `Giày ${styleCode}`,
  colorwayName: 'Đen/Trắng',
  subtitle: 'Chạy bộ · Nam',
  image: { url: `https://x.test/${styleCode}.png`, alt: `Ảnh ${styleCode}` },
  price: 3_290_000,
  salePrice: null,
  discountPercent: null,
  colorwayCount: 1,
  colorways: [],
  badges: [],
  isSoldOut: false,
  rating: null,
  ...extra,
})

const FACETS: ProductFacets = {
  total: 2,
  gender: [{ value: 'MEN', count: 2 }],
  category: [{ slug: 'giay', name: 'Giày', count: 2 }],
  sport: [{ value: 'chay-bo', name: 'Chạy bộ', count: 1 }],
  size: [{ value: '42', count: 2 }],
  color: [
    { value: 'BLACK', count: 2 },
    { value: 'WHITE', count: 1 },
  ],
  onSale: 1,
  price: { min: 1_000_000, max: 3_290_000 },
}

/** API giả: thẻ đầu tiên mang tên bộ lọc màu, để thấy kết quả đổi theo URL. */
function setup(url: string) {
  const fetch = fakeApi({
    '/categories': { data: CATEGORY_TREE },
    '/sports': { data: SPORTS },
    '/products/facets': FACETS,
    '/products': (requestUrl: URL) => {
      const color = requestUrl.searchParams.get('color') ?? 'ALL'
      const page = Number(requestUrl.searchParams.get('page') ?? '1')
      return {
        data: [
          card(`${color}-${page}`, { salePrice: 2_632_000, discountPercent: 20, badges: ['SALE'] }),
        ],
        meta: { page, limit: 24, total: 30, totalPages: 2 },
      }
    },
  })
  const view = renderApp(url)
  return { ...view, fetch, user: userEvent.setup() }
}

const products = () => within(screen.getByRole('main'))
const productCalls = (fetch: ReturnType<typeof setup>['fetch']) =>
  fetch.mock.calls.map(([input]) => String(input)).filter((u) => u.startsWith('/api/v1/products?'))

describe('ProductListPage', () => {
  it('FR-CAT-03: sends the URL filters to the API and shows the cards', async () => {
    const { fetch } = setup('/san-pham?gender=MEN&color=BLACK&utm_source=mail')

    expect(await products().findByRole('link', { name: 'Giày BLACK-1' })).toHaveAttribute(
      'href',
      '/san-pham/san-pham-black-1?mau=BLACK-1',
    )
    expect(productCalls(fetch)).toContain('/api/v1/products?group=product&gender=MEN&color=BLACK')
    expect(products().getByText('30 kết quả')).toBeInTheDocument()
    expect(products().getByText('Giảm 20%')).toBeInTheDocument()
    expect(products().getByText('Sale')).toBeInTheDocument()
    expect(products().getByRole('checkbox', { name: /Đen/ })).toBeChecked()
  })

  it('NFR-06: folds the filters behind a button on narrow screens', async () => {
    const { user } = setup('/san-pham')
    const toggle = await screen.findByRole('button', { name: 'Lọc & sắp xếp' })
    // Lớp `max-md:hidden` chỉ ẩn ở màn hẹp; jsdom không áp CSS nên kiểm tra lớp và aria-expanded
    const panel = () => document.getElementById('filter-panel')

    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(panel()).toHaveClass('max-md:hidden')
    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(panel()).not.toHaveClass('max-md:hidden')
    await user.click(products().getByRole('button', { name: 'Đóng bộ lọc' }))
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
  })

  it('FR-CAT-03: puts a chosen filter in the URL and Back restores the previous one', async () => {
    const { user, router } = setup('/san-pham?color=BLACK')
    await products().findByRole('link', { name: 'Giày BLACK-1' })

    await user.click(products().getByRole('checkbox', { name: /Trắng/ }))

    expect(router.state.location.search).toBe('?color=BLACK%2CWHITE')
    expect(await products().findByRole('link', { name: 'Giày BLACK,WHITE-1' })).toBeInTheDocument()

    await act(() => router.navigate(-1))

    expect(router.state.location.search).toBe('?color=BLACK')
    expect(await products().findByRole('link', { name: 'Giày BLACK-1' })).toBeInTheDocument()
    expect(products().getByRole('checkbox', { name: /Trắng/ })).not.toBeChecked()
  })

  it('FR-CAT-05: changes the sort and pages with real links', async () => {
    const { user, router } = setup('/san-pham?color=BLACK&page=2')
    await products().findByRole('link', { name: 'Giày BLACK-2' })

    expect(products().getByRole('link', { name: 'Trang trước' })).toHaveAttribute(
      'href',
      '/san-pham?color=BLACK',
    )

    await user.selectOptions(
      products().getByRole('combobox', { name: 'Sắp xếp theo' }),
      'price_asc',
    )

    // Đổi sắp xếp thì về trang 1
    expect(router.state.location.search).toBe('?color=BLACK&sort=price_asc')
  })

  it('FR-CAT-06: shows the results of the search on the URL, with the word kept in the header', async () => {
    setup('/san-pham?q=ao')

    expect(await products().findByRole('heading', { name: 'Kết quả cho "ao"' })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Tìm sản phẩm' })).toHaveValue('ao')
  })

  it('FR-CAT-03: applies the price range and the sale filter', async () => {
    const { user, router } = setup('/san-pham')
    await products().findByRole('link', { name: 'Giày ALL-1' })

    await user.type(products().getByLabelText('Giá đến'), '2000000')
    await user.click(products().getByRole('button', { name: 'Áp dụng' }))
    expect(router.state.location.search).toBe('?maxPrice=2000000')

    await user.click(products().getByRole('checkbox', { name: /Đang giảm giá/ }))
    expect(router.state.location.search).toBe('?maxPrice=2000000&onSale=true')
  })

  it('FR-CAT-03: keeps both ends of the price range', async () => {
    const { user, router } = setup('/san-pham')
    await products().findByRole('link', { name: 'Giày ALL-1' })

    await user.type(products().getByLabelText('Giá từ'), '500000')
    await user.type(products().getByLabelText('Giá đến'), '2000000')
    await user.click(products().getByRole('button', { name: 'Áp dụng' }))

    expect(router.state.location.search).toBe('?minPrice=500000&maxPrice=2000000')
  })

  it('FR-CAT-03: removes one chosen filter from its chip, or all of them but the search', async () => {
    const { user, router } = setup('/san-pham?q=ao&color=BLACK,WHITE&onSale=true')
    await products().findByRole('link', { name: /^Giày / })
    const chips = () => within(products().getByRole('list', { name: 'Bộ lọc đang chọn' }))

    await user.click(chips().getByRole('button', { name: 'Bỏ lọc Đen' }))
    expect(router.state.location.search).toBe('?q=ao&onSale=true&color=WHITE')

    await user.click(products().getByRole('button', { name: 'Xoá bộ lọc' }))
    expect(router.state.location.search).toBe('?q=ao')
  })
})

describe('ProductListPage filters', () => {
  it('FR-CAT-03: names a chosen filter in Vietnamese even when the facets do not count it', async () => {
    setup('/san-pham?gender=WOMEN&color=RED')

    const chips = within(
      await screen.findByRole('list', { name: 'Bộ lọc đang chọn' }, { timeout: 3000 }),
    )
    expect(chips.getByRole('button', { name: 'Bỏ lọc Nữ' })).toBeInTheDocument()
    expect(chips.getByRole('button', { name: 'Bỏ lọc Đỏ' })).toBeInTheDocument()
  })

  it('FR-CAT-03: keeps a group open after its last choice is cleared', async () => {
    const { user } = setup('/san-pham?color=BLACK')
    const color = await screen.findByRole('checkbox', { name: /Đen/ }, { timeout: 3000 })

    await user.click(color)

    expect(color.closest('details')).toHaveAttribute('open')
  })
})

describe('ProductListPage with a bad price filter', () => {
  it('FR-CAT-03: rejects a minimum above the maximum in the form, keeping the list', async () => {
    const { user, router } = setup('/san-pham')
    await screen.findByRole('complementary', { name: 'Bộ lọc' })

    await user.type(screen.getByLabelText('Giá từ'), '500000')
    await user.type(screen.getByLabelText('Giá đến'), '100000')
    await user.click(screen.getByRole('button', { name: 'Áp dụng' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Giá từ phải nhỏ hơn')
    expect(router.state.location.search).toBe('')
  })

  it('FR-CAT-03: offers to clear the filters when the URL holds ones the API rejects', async () => {
    fakeApi({
      '/categories': { data: CATEGORY_TREE },
      '/sports': { data: SPORTS },
      '/products': () =>
        new Response(JSON.stringify({ status: 400, code: 'VALIDATION_ERROR', title: 'Sai' }), {
          status: 400,
          headers: { 'Content-Type': 'application/problem+json' },
        }),
    })
    const { router } = renderApp('/san-pham?minPrice=5&maxPrice=1')

    await userEvent.click(await screen.findByRole('button', { name: 'Xoá bộ lọc' }))

    expect(router.state.location.search).toBe('')
  })

  it('FR-CAT-06: says a one-letter search is too short instead of showing an error', async () => {
    setup('/san-pham?q=a')

    expect(await screen.findByText('Gõ ít nhất 2 ký tự để tìm.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem tất cả sản phẩm' })).toBeInTheDocument()
  })
})
