import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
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
      colorways: [],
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
  it('WEB-21: links to the listing for new arrivals and the featured story', () => {
    fakeApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })

    renderApp('/')

    expect(main().getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(main().getByRole('link', { name: 'Khám phá đồ chạy bộ' })).toHaveAttribute(
      'href',
      '/san-pham?sport=chay-bo',
    )
    expect(main().getByRole('link', { name: 'Xem sản phẩm' })).toHaveAttribute(
      'href',
      '/san-pham?q=Pace+Runner',
    )
  })

  it('FR-CAT-09: shows two product rails, each linking to its listing', async () => {
    const fetch = fakeApi({
      '/categories': { data: CATEGORY_TREE },
      '/sports': { data: SPORTS },
      '/products': NEWEST,
    })

    renderApp('/')

    const rail = within(await main().findByRole('list', { name: 'Hàng mới về' }))
    expect(await rail.findByRole('link', { name: 'Stride Pace' })).toBeInTheDocument()
    expect(rail.getByText('Mới')).toBeInTheDocument()
    for (const query of ['sort=newest&limit=12', 'sort=featured&limit=12']) {
      expect(fetch).toHaveBeenCalledWith(
        `/api/v1/products?group=product&${query}`,
        expect.anything(),
      )
    }
  })

  it('NFR-07: holds the space of a rail while it loads', () => {
    fakeApi({
      '/categories': { data: CATEGORY_TREE },
      '/sports': { data: SPORTS },
      '/products': NEWEST,
    })

    renderApp('/')

    const section = main().getByRole('heading', { name: 'Hàng mới về' }).closest('section')
    expect(section?.querySelector('ul[aria-hidden="true"] li')).not.toBeNull()
  })

  it('NFR-11: rail buttons only scroll on demand and are off at both ends', async () => {
    fakeApi({
      '/categories': { data: CATEGORY_TREE },
      '/sports': { data: SPORTS },
      '/products': NEWEST,
    })

    renderApp('/')

    await main().findByRole('list', { name: 'Hàng mới về' })
    expect(main().getByRole('button', { name: 'Hàng mới về: xem trước' })).toBeDisabled()
    expect(main().getByRole('button', { name: 'Hàng mới về: xem tiếp' })).toBeDisabled()
  })

  it('FR-CAT-01: lists sports from the API', async () => {
    fakeApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })

    renderApp('/')

    expect(await main().findByRole('link', { name: 'Yoga' })).toHaveAttribute(
      'href',
      '/san-pham?sport=yoga',
    )
  })

  it('WEB-04: still renders when the API is down', async () => {
    fakeApi({})

    renderApp('/')

    expect(main().getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(
      main().queryByRole('heading', { name: 'Chọn theo môn thể thao' }),
    ).not.toBeInTheDocument()
    await vi.waitFor(() =>
      expect(main().queryByRole('heading', { name: 'Hàng mới về' })).not.toBeInTheDocument(),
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

  it('NFR-11: the banner changes only when the shopper asks', async () => {
    fakeApi({ '/categories': { data: CATEGORY_TREE }, '/sports': { data: SPORTS } })
    renderApp('/')
    const ui = userEvent.setup()

    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent('Ra khỏi lối quen.')
    await ui.click(screen.getByRole('button', { name: 'Ảnh trước' }))

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Đón gió đầu ngày.')
  })
})
