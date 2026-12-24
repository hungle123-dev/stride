import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AdminReview } from '@/features/admin/api/admin-reviews-api.ts'
import { setSession } from '@/lib/api-client.ts'
import { ADMIN_USER } from '@/testing/mocks/fake-admin.ts'
import { json, problem, readRequest, type Request } from '@/testing/mocks/fake-http.ts'
import { renderApp } from '@/testing/render.tsx'

afterEach(() => {
  setSession(null)
  vi.restoreAllMocks()
})

const review = (n: number, extra: Partial<AdminReview> = {}): AdminReview => ({
  id: `r${n}`,
  rating: n,
  comment: `Nhận xét ${n}`,
  isHidden: false,
  createdAt: '2026-12-20T03:00:00.000Z',
  updatedAt: '2026-12-20T03:00:00.000Z',
  product: { slug: 'stride-pace-men', name: 'Stride Pace' },
  author: { fullName: `Khách ${n}`, email: `khach${n}@example.com` },
  ...extra,
})

/** Server giả: lọc theo trạng thái như API thật, PATCH đổi `isHidden` của dòng đó. */
function fakeReviews(rows: AdminReview[], patch?: Response) {
  const requests: Request[] = []
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
    const request = readRequest(input, init)
    requests.push(request)
    const url = new URL(String(input), 'http://localhost')
    if (request.path === '/auth/refresh') return json({ accessToken: 't', user: ADMIN_USER })
    if (request.method === 'PATCH') {
      if (patch) return patch
      const row = rows.find(({ id }) => request.path.endsWith(`/${id}`))!
      row.isHidden = (request.body as { isHidden: boolean }).isHidden
      return json(row)
    }
    if (!request.path.startsWith('/admin/reviews?')) return problem(404, 'NOT_FOUND')
    const status = url.searchParams.get('status')
    const data = rows.filter((r) => status === null || r.isHidden === (status === 'HIDDEN'))
    return json({ data, meta: { page: 1, limit: 20, total: data.length, totalPages: 1 } })
  })
  return requests
}

describe('admin reviews', () => {
  it('FR-REV-05: lists reviews with the author and filters by product and status from the URL', async () => {
    const requests = fakeReviews([review(5), review(1, { isHidden: true })])
    renderApp('/admin/danh-gia?status=HIDDEN')
    const ui = userEvent.setup()

    expect(await screen.findByText('khach1@example.com')).toBeInTheDocument()
    expect(screen.queryByText('Khách 5')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Trạng thái')).toHaveValue('HIDDEN')

    await ui.selectOptions(screen.getByLabelText('Trạng thái'), '')
    await ui.type(screen.getByLabelText('Slug sản phẩm'), 'stride-pace-men')
    await ui.click(screen.getByRole('button', { name: 'Lọc' }))

    expect(await screen.findByText('Khách 5')).toBeInTheDocument()
    expect(requests.at(-1)?.path).toBe('/admin/reviews?page=1&limit=20&product=stride-pace-men')
  })

  it('BR-21: hides a review and shows it again', async () => {
    const requests = fakeReviews([review(4)])
    renderApp('/admin/danh-gia')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Ẩn đánh giá của Khách 4' }))
    expect(await screen.findByText('Đã ẩn đánh giá của Khách 4.')).toBeInTheDocument()
    const row = screen.getByRole('row', { name: /Khách 4/ })
    expect(await within(row).findByText('Đã ẩn')).toBeInTheDocument()

    await ui.click(within(row).getByRole('button', { name: 'Hiện lại đánh giá của Khách 4' }))
    expect(await screen.findByText('Đã hiện lại đánh giá của Khách 4.')).toBeInTheDocument()
    expect(requests.filter(({ method }) => method === 'PATCH').map(({ body }) => body)).toEqual([
      { isHidden: true },
      { isHidden: false },
    ])
  })

  it('FR-REV-05: says why when the review is gone', async () => {
    fakeReviews([review(3)], problem(404, 'NOT_FOUND'))
    renderApp('/admin/danh-gia')
    const ui = userEvent.setup()

    await ui.click(await screen.findByRole('button', { name: 'Ẩn đánh giá của Khách 3' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Đánh giá này không còn: khách vừa xoá.',
    )
  })
})
