import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CATEGORY_TREE, fakeApi, SPORTS } from '@/testing/mocks/fake-api.ts'
import { renderApp } from '@/testing/render.tsx'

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
  it('WEB-21: links to the listing for each gender, new arrivals and sale', async () => {
    fakeApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })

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

  it('WEB-19: shows the store promises and jumps from the banner to shopping by gender', () => {
    fakeApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })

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

  it('FR-CAT-09: shows three product rails, each linking to its listing', async () => {
    const fetch = fakeApi({
      '/categories': { data: CATEGORY_TREE },
      '/sports': { data: SPORTS },
      '/products': NEWEST,
    })

    renderApp('/')

    const rail = within(await main().findByRole('list', { name: 'Hàng mới' }))
    expect(await rail.findByRole('link', { name: 'Stride Pace' })).toBeInTheDocument()
    expect(rail.getByText('Mới')).toBeInTheDocument()
    for (const query of ['sort=newest&limit=12', 'limit=12', 'onSale=true&limit=12']) {
      expect(fetch).toHaveBeenCalledWith(`/api/v1/products?${query}`, expect.anything())
    }
    expect(main().getByRole('link', { name: 'Xem tất cả đang giảm giá' })).toHaveAttribute(
      'href',
      '/san-pham?onSale=true',
    )
    expect(main().getByRole('link', { name: 'Xem tất cả nổi bật' })).toHaveAttribute(
      'href',
      '/san-pham',
    )
  })

  it('NFR-07: holds the space of a rail while it loads', () => {
    fakeApi({
      '/categories': { data: CATEGORY_TREE },
      '/sports': { data: SPORTS },
      '/products': NEWEST,
    })

    renderApp('/')

    const section = main().getByRole('heading', { name: 'Hàng mới' }).closest('section')
    expect(section?.querySelector('ul[aria-hidden="true"] li')).not.toBeNull()
  })

  it('NFR-11: rail buttons only scroll on demand and are off at both ends', async () => {
    fakeApi({
      '/categories': { data: CATEGORY_TREE },
      '/sports': { data: SPORTS },
      '/products': NEWEST,
    })

    renderApp('/')

    await main().findByRole('list', { name: 'Hàng mới' })
    expect(main().getByRole('button', { name: 'Hàng mới: xem trước' })).toBeDisabled()
    expect(main().getByRole('button', { name: 'Hàng mới: xem tiếp' })).toBeDisabled()
  })

  it('FR-CAT-01: lists sports from the API', async () => {
    fakeApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })

    renderApp('/')

    expect(await main().findByRole('link', { name: 'Yoga' })).toHaveAttribute(
      'href',
      '/san-pham?sport=yoga',
    )
  })

  it('FR-CAT-01: offers a tile for each top-level category, naming only the category', async () => {
    fakeApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })

    renderApp('/')

    const tiles = within(await main().findByRole('region', { name: 'Mua theo loại hàng' }))
    const shoes = tiles.getByRole('link', { name: 'Giày' })
    expect(shoes).toHaveAttribute('href', '/san-pham?category=giay')
    expect(tiles.getByText('Chạy bộ · Bóng rổ')).toBeInTheDocument()
    expect(tiles.getAllByRole('link')).toHaveLength(CATEGORY_TREE.length)
  })

  it('WEB-04: still renders when the API is down', async () => {
    fakeApi({})

    renderApp('/')

    expect(main().getByRole('link', { name: 'Xem hàng sale' })).toBeInTheDocument()
    expect(main().queryByRole('heading', { name: 'Mua theo môn' })).not.toBeInTheDocument()
    expect(main().queryByRole('heading', { name: 'Mua theo loại hàng' })).not.toBeInTheDocument()
    expect(await main().findByRole('heading', { name: 'Mua theo giới tính' })).toBeInTheDocument()
    await vi.waitFor(() =>
      expect(main().queryByRole('heading', { name: 'Hàng mới' })).not.toBeInTheDocument(),
    )
  })
})

describe('layout', () => {
  it('INF-08: renders the header navigation and a 404 page for unknown URLs', async () => {
    fakeApi({ '/categories': { data: [] }, '/sports': { data: [] } })

    renderApp('/khong-co')

    expect(screen.getByRole('navigation', { name: 'Danh mục chính' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Không tìm thấy trang' })).toBeInTheDocument()
  })
})
