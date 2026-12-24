import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ProductReview, ReviewPage } from '@/features/reviews/api/reviews-api.ts'
import { CATEGORY_TREE, fakeApi, SPORTS } from '@/testing/mocks/fake-api.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  vi.restoreAllMocks()
})

const PRODUCT = {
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
      sizes: [{ skuId: 'k42', size: '42', stockStatus: 'IN_STOCK' }],
    },
  ],
}

const review = (id: string, extra: Partial<ProductReview> = {}): ProductReview => ({
  id,
  author: 'Nguyễn A.',
  rating: 5,
  comment: null,
  createdAt: '2026-12-20T03:00:00.000Z',
  ...extra,
})

const SUMMARY: ReviewPage['summary'] = {
  rating: { average: 4.5, count: 2 },
  byStars: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: stars >= 4 ? 1 : 0 })),
}

/** `pages[n]` là trang n + 1 mà API trả về. */
function setup(pages: ProductReview[][], summary = SUMMARY) {
  const fetch = fakeApi({
    '/categories': { data: CATEGORY_TREE },
    '/sports': { data: SPORTS },
    '/products/stride-pace-men': PRODUCT,
    '/products/stride-pace-men/reviews': (url: URL) => {
      const page = Number(url.searchParams.get('page'))
      return {
        data: pages[page - 1] ?? [],
        meta: { page, limit: 10, total: summary.rating?.count ?? 0, totalPages: pages.length },
        summary,
      }
    },
  })
  renderApp('/san-pham/stride-pace-men')
  return { fetch, user: userEvent.setup() }
}

const section = async () =>
  within(await screen.findByRole('region', { name: 'Đánh giá' }, { timeout: 3000 }))

describe('ReviewSection', () => {
  it('FR-REV-02, FR-REV-03, FR-REV-04: shows the average, counts per star and reviews as text', async () => {
    setup([
      [
        review('r1', { author: 'Trần B.', rating: 4, comment: '<b>Êm</b>\nđi cả ngày' }),
        review('r2'),
      ],
    ])

    const reviews = await section()
    expect(await reviews.findByText('4,5')).toBeInTheDocument()
    expect(reviews.getByText(/2 đánh giá/)).toBeInTheDocument()
    expect(reviews.getByText('5 sao')).toBeInTheDocument()
    const items = within(reviews.getByRole('list', { name: 'Đánh giá của khách' })).getAllByRole(
      'listitem',
    )
    expect(items.map((item) => within(item).getByText(/\.$/).textContent)).toEqual([
      'Trần B.',
      'Nguyễn A.',
    ])
    expect(within(items[0]!).getByText('4 trên 5 sao')).toBeInTheDocument()
    // Nhận xét là chữ, thẻ HTML hiện nguyên văn
    expect(within(items[0]!).getByText(/<b>Êm<\/b>/)).toBeInTheDocument()
  })

  it('FR-REV-02: loads the next page of reviews until there is none left', async () => {
    const { user } = setup([[review('r1')], [review('r2', { author: 'Lê C.' })]])

    const reviews = await section()
    await user.click(await reviews.findByRole('button', { name: 'Xem thêm đánh giá' }))

    expect(await reviews.findByText('Lê C.')).toBeInTheDocument()
    expect(reviews.getAllByRole('listitem')).toHaveLength(2)
    expect(reviews.queryByRole('button', { name: 'Xem thêm đánh giá' })).toBeNull()
  })

  it('FR-REV-03: says so when the product has no review yet', async () => {
    setup([], { rating: null, byStars: SUMMARY.byStars.map(({ stars }) => ({ stars, count: 0 })) })

    expect(await (await section()).findByText('Chưa có đánh giá nào.')).toBeInTheDocument()
  })
})
