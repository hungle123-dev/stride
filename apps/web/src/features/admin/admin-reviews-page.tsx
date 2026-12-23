import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { readText } from '../../shared/form-data.ts'
import { formatDateTime } from '../../shared/format-date.ts'
import { messageFor } from '../../shared/message-for.ts'
import { Button } from '../../shared/ui/button.tsx'
import { DataTable } from '../../shared/ui/data-table.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { NoticeText, type Notice } from '../../shared/ui/notice-text.tsx'
import { Pagination } from '../../shared/ui/pagination.tsx'
import { Stars } from '../../shared/ui/rating.tsx'
import { readPage } from '../../shared/url-params.ts'
import { productDetailPath } from '../catalog/index.ts'
import type { AdminReview, AdminReviewFilters } from './admin-reviews-api.ts'
import { useAdminReviews, useSetReviewHidden } from './use-admin-reviews.ts'

const FILTER_KEYS = ['product', 'status'] as const

// Khách có thể xoá đánh giá của mình bất cứ lúc nào, kể cả lúc nhân viên đang xem
const TOGGLE_ERRORS = { NOT_FOUND: 'Đánh giá này không còn: khách vừa xoá.' }

function readFilters(params: URLSearchParams): AdminReviewFilters {
  const value = (key: string) => params.get(key)?.trim() ?? ''
  return { product: value('product'), status: value('status'), page: readPage(params) }
}

/** `/admin/danh-gia?product&status&page` (WEB-25, FR-REV-05): mọi đánh giá, mới nhất trước. */
export function AdminReviewsPage() {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const reviews = useAdminReviews(filters)
  const [notice, setNotice] = useState<Notice>(null)
  const filtered = FILTER_KEYS.some((key) => filters[key] !== '')

  return (
    <section className="space-y-6">
      <title>Đánh giá | Quản trị Stride</title>
      <h1 className="text-2xl font-bold">Đánh giá</h1>
      <FilterForm key={params.toString()} filters={filters} onApply={(next) => setParams(next)} />
      <NoticeText notice={notice} />
      {reviews.isPending ? (
        <LoadingMessage />
      ) : reviews.isError ? (
        <ErrorMessage what="đánh giá" error={reviews.error} />
      ) : reviews.data.meta.total === 0 ? (
        <p>{filtered ? 'Không có đánh giá nào khớp bộ lọc.' : 'Chưa có đánh giá nào.'}</p>
      ) : (
        <>
          <DataTable
            columns={[
              { label: 'Sản phẩm' },
              { label: 'Khách' },
              { label: 'Đánh giá' },
              { label: 'Ngày', wideOnly: true },
              { label: 'Trạng thái' },
            ]}
          >
            {reviews.data.data.map((review) => (
              <ReviewRow key={review.id} review={review} onNotice={setNotice} />
            ))}
          </DataTable>
          <Pagination
            params={params}
            page={filters.page}
            totalPages={reviews.data.meta.totalPages}
          />
        </>
      )}
    </section>
  )
}

function ReviewRow({ review, onNotice }: { review: AdminReview; onNotice: (n: Notice) => void }) {
  const toggle = useSetReviewHidden()
  const { author, product } = review
  const onToggle = async () => {
    onNotice(null)
    try {
      await toggle.mutateAsync({ id: review.id, isHidden: !review.isHidden })
      const done = review.isHidden ? 'Đã hiện lại' : 'Đã ẩn'
      onNotice({ tone: 'success', text: `${done} đánh giá của ${author.fullName}.` })
    } catch (error) {
      onNotice({
        tone: 'error',
        text: messageFor(error, TOGGLE_ERRORS, 'Không đổi được, hãy thử lại.'),
      })
    }
  }
  return (
    <tr>
      <td>
        <Link to={productDetailPath(product.slug)} className="underline">
          {product.name}
        </Link>
      </td>
      <td>
        {author.fullName}
        <span className="block text-xs text-neutral-500">{author.email}</span>
      </td>
      <td className="max-w-md">
        <Stars value={review.rating} />
        {/* Dạng chữ, không render HTML của khách */}
        {review.comment && <p className="whitespace-pre-line text-sm">{review.comment}</p>}
      </td>
      <td className="hidden sm:table-cell">{formatDateTime(review.createdAt)}</td>
      <td className="space-y-1 text-sm">
        <span className="block">{review.isHidden ? 'Đã ẩn' : 'Đang hiện'}</span>
        <Button
          variant="secondary"
          size="sm"
          disabled={toggle.isPending}
          aria-label={`${review.isHidden ? 'Hiện lại' : 'Ẩn'} đánh giá của ${author.fullName}`}
          onClick={() => void onToggle()}
        >
          {review.isHidden ? 'Hiện lại' : 'Ẩn'}
        </Button>
      </td>
    </tr>
  )
}

function FilterForm({
  filters,
  onApply,
}: {
  filters: AdminReviewFilters
  onApply: (params: URLSearchParams) => void
}) {
  const field = 'block w-full rounded border border-neutral-300 px-3 py-2 text-sm'
  return (
    <form
      role="search"
      aria-label="Lọc đánh giá"
      className="grid gap-3 sm:grid-cols-3 sm:items-end"
      onSubmit={(event) => {
        event.preventDefault()
        const data = new FormData(event.currentTarget)
        // Lọc mới thì về trang 1: không giữ `page`
        const next = new URLSearchParams()
        for (const key of FILTER_KEYS) {
          const value = readText(data, key)
          if (value !== '') next.set(key, value)
        }
        onApply(next)
      }}
    >
      <label className="space-y-1 text-sm">
        <span className="block font-medium">Slug sản phẩm</span>
        <input type="search" name="product" defaultValue={filters.product} className={field} />
      </label>
      <label className="space-y-1 text-sm">
        <span className="block font-medium">Trạng thái</span>
        <select name="status" defaultValue={filters.status} className={field}>
          <option value="">Tất cả</option>
          <option value="VISIBLE">Đang hiện</option>
          <option value="HIDDEN">Đã ẩn</option>
        </select>
      </label>
      <Button type="submit" variant="secondary">
        Lọc
      </Button>
    </form>
  )
}
