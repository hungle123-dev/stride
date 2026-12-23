import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CATEGORY_TREE, mockApi, SPORTS } from '../../test/mock-api.ts'
import { renderApp } from '../../test/render.tsx'

const NEWEST = {
  data: [
    {
      productSlug: 'stride-pace-men',
      styleCode: 'SP-001',
      name: 'Stride Pace',
      colorwayName: 'Đen',
      subtitle: 'Chạy bộ · Nam',
      image: null,
      price: 3_290_000,
      salePrice: null,
      discountPercent: null,
      colorwayCount: 1,
      badges: ['NEW'],
      isSoldOut: false,
    },
  ],
  meta: { page: 1, limit: 4, total: 1, totalPages: 1 },
}
afterEach(() => {
  vi.restoreAllMocks()
})

const main = () => within(screen.getByRole('main'))

describe('HomePage', () => {
  it('links to the listing for each gender, new arrivals and sale', async () => {
    mockApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })

    renderApp('/')

    expect(main().getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(main().getByRole('link', { name: 'Xem hàng mới' })).toHaveAttribute(
      'href',
      '/san-pham?sort=newest',
    )
    expect(main().getByRole('link', { name: 'Nữ' })).toHaveAttribute(
      'href',
      '/san-pham?gender=WOMEN',
    )
    expect(main().getByRole('link', { name: 'Xem hàng sale' })).toHaveAttribute(
      'href',
      '/san-pham?onSale=true',
    )
  })

  it('shows the store promises and jumps from the banner to shopping by gender', () => {
    mockApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })

    renderApp('/')

    const promises = screen.getByRole('list', { name: 'Cam kết của Stride' })
    expect(within(promises).getByText('Thanh toán khi nhận hàng (COD)')).toBeInTheDocument()
    expect(main().getByRole('link', { name: 'Mua theo giới tính' })).toHaveAttribute(
      'href',
      '#gender-title',
    )
    expect(main().getByRole('heading', { name: 'Mua theo giới tính' })).toHaveAttribute(
      'id',
      'gender-title',
    )
  })

  it('FR-CAT-09: shows the four newest products', async () => {
    const fetch = mockApi({
      '/categories': { data: CATEGORY_TREE },
      '/sports': { data: SPORTS },
      '/products': NEWEST,
    })

    renderApp('/')

    expect(await main().findByRole('link', { name: 'Stride Pace' })).toBeInTheDocument()
    expect(main().getByText('Mới')).toBeInTheDocument()
    expect(fetch).toHaveBeenCalledWith('/api/v1/products?sort=newest&limit=4', expect.anything())
  })

  it('FR-CAT-01: lists sports from the API', async () => {
    mockApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })

    renderApp('/')

    expect(await main().findByRole('link', { name: 'Yoga' })).toHaveAttribute(
      'href',
      '/san-pham?sport=yoga',
    )
  })

  it('still renders when the API is down', async () => {
    mockApi({})

    renderApp('/')

    expect(main().getByRole('link', { name: 'Xem hàng sale' })).toBeInTheDocument()
    expect(main().queryByRole('heading', { name: 'Mua theo môn' })).not.toBeInTheDocument()
  })
})

describe('layout', () => {
  it('renders the header navigation and a 404 page for unknown URLs', async () => {
    mockApi({ '/categories': { data: [] }, '/sports': { data: [] } })

    renderApp('/khong-co')

    expect(screen.getByRole('navigation', { name: 'Danh mục chính' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Không tìm thấy trang' })).toBeInTheDocument()
  })
})
