import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { MyReviewState } from '@/features/reviews/api/reviews-api.ts'
import { problem } from '@/testing/mocks/fake-http.ts'
import { fakeStore } from '@/testing/mocks/fake-store.ts'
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

const NO_REVIEWS = {
  data: [],
  meta: { page: 1, limit: 10, total: 0, totalPages: 0 },
  summary: { rating: null, byStars: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: 0 })) },
}

const MINE = '/products/stride-pace-men/reviews/me'
const REVIEW = {
  rating: 3,
  comment: 'Hơi chật',
  isHidden: true,
  createdAt: '2026-12-20T03:00:00.000Z',
  updatedAt: '2026-12-20T03:00:00.000Z',
}

/** `put` trả Response để giả lập lỗi; không truyền thì server nhận như thường. */
function setup(
  mine: MyReviewState,
  { signedIn = true, put = undefined as Response | undefined } = {},
) {
  const store = fakeStore({
    signedIn,
    routes: { '/products/stride-pace-men': PRODUCT },
    override: ({ method, path, body }) => {
      if (path.startsWith('/products/stride-pace-men/reviews?')) return Response.json(NO_REVIEWS)
      if (path !== MINE) return undefined
      if (method === 'GET') return Response.json(mine)
      if (method === 'DELETE') return new Response(null, { status: 204 })
      return put ?? Response.json({ ...REVIEW, ...(body as object), isHidden: false })
    },
  })
  renderApp('/san-pham/stride-pace-men')
  return { ...store, user: userEvent.setup() }
}

const form = async (name: string) =>
  within(await screen.findByRole('form', { name }, { timeout: 3000 }))

describe('MyReview', () => {
  it('FR-REV-01: a customer who received the product rates it with the keyboard and writes a comment', async () => {
    const { user, requests } = setup({ canReview: true, review: null })

    const write = await form('Viết đánh giá')
    await user.click(write.getByRole('radio', { name: '1 sao' }))
    await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')
    await user.type(write.getByLabelText(/Nhận xét/), '  Êm chân  ')
    await user.click(write.getByRole('button', { name: 'Gửi đánh giá' }))

    expect(await screen.findByText('Đã lưu đánh giá.')).toBeInTheDocument()
    expect(requests.find(({ method }) => method === 'PUT')?.body).toEqual({
      rating: 4,
      comment: 'Êm chân',
    })
    expect(await form('Đánh giá của bạn')).toBeTruthy()
  })

  it('FR-REV-01, BR-19: shows no form to guests or to customers who have not received it', async () => {
    const { requests } = setup({ canReview: false, review: null })
    expect(await screen.findByText('Chưa có đánh giá nào.', {}, { timeout: 3000 })).toBeVisible()
    expect(screen.queryByRole('form', { name: 'Viết đánh giá' })).toBeNull()
    expect(requests.some(({ path }) => path === MINE)).toBe(true)
    vi.restoreAllMocks()

    const guest = setup({ canReview: true, review: null }, { signedIn: false })
    expect(
      await screen.findAllByText('Chưa có đánh giá nào.', {}, { timeout: 3000 }),
    ).not.toHaveLength(0)
    expect(guest.requests.some(({ path }) => path === MINE)).toBe(false)
  })

  it('BR-20: fills in the existing review, says when staff hid it, and deletes it', async () => {
    const { user, requests } = setup({ canReview: true, review: REVIEW })

    const mine = await form('Đánh giá của bạn')
    expect(mine.getByRole('radio', { name: '3 sao' })).toBeChecked()
    expect(mine.getByLabelText(/Nhận xét/)).toHaveValue('Hơi chật')
    expect(mine.getByText(/đang bị ẩn/)).toBeInTheDocument()
    await user.click(mine.getByRole('button', { name: 'Xoá đánh giá' }))
    // Phải xác nhận trong hộp hỏi lại rồi mới xoá
    expect(requests.some(({ method }) => method === 'DELETE')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Xoá' }))

    expect(await screen.findByText('Đã xoá đánh giá.')).toBeInTheDocument()
    expect(requests.some(({ method }) => method === 'DELETE')).toBe(true)
    const empty = await form('Viết đánh giá')
    expect(empty.getByLabelText(/Nhận xét/)).toHaveValue('')
  })

  it('FR-REV-01: asks for stars first, and explains when the server says no', async () => {
    const { user } = setup(
      { canReview: true, review: null },
      { put: problem(403, 'REVIEW_NOT_ALLOWED') },
    )

    const write = await form('Viết đánh giá')
    await user.click(write.getByRole('button', { name: 'Gửi đánh giá' }))
    expect(write.getByText('Chọn số sao.')).toBeInTheDocument()
    expect(write.getByRole('radio', { name: '1 sao' })).toHaveFocus()

    await user.click(write.getByRole('radio', { name: '5 sao' }))
    await user.click(write.getByRole('button', { name: 'Gửi đánh giá' }))
    expect(await write.findByRole('alert')).toHaveTextContent(
      'Bạn chỉ đánh giá được sản phẩm đã nhận hàng.',
    )
  })
})
