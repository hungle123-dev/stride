import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { Stars } from '@/components/display/stars.tsx'
import { Tag } from '@/components/display/tag.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { FIELD_CLASS } from '@/components/forms/field-class.ts'
import { Pagination } from '@/components/navigation/pagination.tsx'
import {
  useAdminReviews,
  useSetReviewHidden,
  type AdminReview,
  type AdminReviewFilters,
} from '@/features/admin/index.ts'
import { productDetailPath } from '@/features/catalog/index.ts'
import { readText } from '@/utils/form-data.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { messageFor } from '@/utils/message-for.ts'
import { readPage } from '@/utils/url-params.ts'

const FILTER_KEYS = ['product', 'status'] as const

// Khách có thể xoá đánh giá của mình bất cứ lúc nào, kể cả lúc nhân viên đang xem
const TOGGLE_ERRORS = { NOT_FOUND: 'Đánh giá này không còn: khách vừa xoá.' }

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
      <PageHeading
        title="Đánh giá"
        subtitle="Khách chỉ đánh giá được sản phẩm đã nhận. Ẩn những đánh giá vi phạm."
      />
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
              { label: 'Ngày', wideOnly: true },
              { label: 'Khách' },
              { label: 'Sản phẩm' },
              { label: 'Đánh giá' },
              { label: 'Trạng thái' },
              { label: 'Thao tác', srOnly: true },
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

function readFilters(params: URLSearchParams): AdminReviewFilters {
  const value = (key: string) => params.get(key)?.trim() ?? ''
  return { product: value('product'), status: value('status'), page: readPage(params) }
}

function FilterForm({
  filters,
  onApply,
}: {
  filters: AdminReviewFilters
  onApply: (params: URLSearchParams) => void
}) {
  const field = FIELD_CLASS
  return (
    <form
      role="search"
      aria-label="Lọc đánh giá"
      className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_10rem_auto] sm:items-end"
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
        <input
          type="search"
          name="product"
          placeholder="ví dụ: stride-pace-runner-2"
          defaultValue={filters.product}
          className={field}
        />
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
      <td className="hidden text-neutral-500 sm:table-cell">{formatDateTime(review.createdAt)}</td>
      <td>
        {author.fullName}
        <span className="block text-xs text-neutral-500">{author.email}</span>
      </td>
      <td>
        <Link to={productDetailPath(product.slug)} className="font-medium hover:text-neutral-500">
          {product.name}
        </Link>
      </td>
      <td className={`max-w-md ${review.isHidden ? 'text-neutral-500' : ''}`}>
        <Stars value={review.rating} />
        {/* Dạng chữ, không render HTML của khách */}
        {review.comment && <p className="whitespace-pre-line">{review.comment}</p>}
      </td>
      <td>
        {review.isHidden ? <Tag tone="plain">Đã ẩn</Tag> : <Tag tone="positive">Đang hiện</Tag>}
      </td>
      <td className="text-right">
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
