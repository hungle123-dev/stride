import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { Stars } from '@/components/display/stars.tsx'
import { Tag } from '@/components/display/tag.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { NoticeText, type Notice } from '@/components/feedback/notice-text.tsx'
import { FilterBar } from '@/components/forms/filter-bar.tsx'
import { InlineSelect } from '@/components/forms/inline-select.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import {
  useAdminReviews,
  useSetReviewHidden,
  type AdminReview,
  type AdminReviewFilters,
} from '@/features/admin/index.ts'
import { productDetailPath } from '@/features/catalog/index.ts'
import { usePageNotice } from '@/hooks/use-page-notice.ts'
import { formatDateTime } from '@/utils/format-date.ts'
import { messageFor } from '@/utils/message-for.ts'
import { readPage } from '@/utils/url-params.ts'

const FILTER_KEYS = ['q', 'status'] as const

// Khách có thể xoá đánh giá của mình bất cứ lúc nào, kể cả lúc nhân viên đang xem
const TOGGLE_ERRORS = { NOT_FOUND: 'Đánh giá này không còn: khách vừa xoá.' }

/** `/admin/danh-gia?q&status&page` (WEB-25, FR-REV-05): mọi đánh giá, mới nhất trước. */
export function AdminReviewsPage() {
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const reviews = useAdminReviews(filters)
  const [notice, setNotice] = usePageNotice()
  const filtered = FILTER_KEYS.some((key) => filters[key] !== '')

  return (
    <section className="space-y-6">
      <title>Đánh giá | Quản trị Stride</title>
      <PageHeading
        title="Đánh giá"
        subtitle="Khách chỉ đánh giá được sản phẩm đã nhận. Ẩn những đánh giá vi phạm."
      />
      <FilterBar
        label="Lọc đánh giá"
        search={{ name: 'q', placeholder: 'Tên sản phẩm', defaultValue: filters.q }}
        onApply={setParams}
      >
        <InlineSelect label="Trạng thái" name="status" defaultValue={filters.status}>
          <option value="">Mọi trạng thái</option>
          <option value="VISIBLE">Đang hiện</option>
          <option value="HIDDEN">Đã ẩn</option>
        </InlineSelect>
      </FilterBar>
      <NoticeText notice={notice} />
      {reviews.isPending ? (
        <LoadingMessage />
      ) : reviews.isLoadingError ? (
        <ErrorMessage what="đánh giá" error={reviews.error} />
      ) : reviews.data.meta.total === 0 ? (
        <EmptyState
          icon="star"
          title={filtered ? 'Không có đánh giá nào khớp bộ lọc' : 'Chưa có đánh giá nào'}
        />
      ) : (
        <>
          <ReviewsTable reviews={reviews.data.data} onNotice={setNotice} />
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

function ReviewsTable({
  reviews,
  onNotice,
}: {
  reviews: AdminReview[]
  onNotice: (notice: Notice) => void
}) {
  return (
    <DataTable
      mobileRows
      columns={[
        { label: 'Ngày', wideOnly: true },
        { label: 'Khách' },
        { label: 'Sản phẩm' },
        { label: 'Đánh giá' },
        { label: 'Trạng thái' },
        { label: 'Thao tác', srOnly: true },
      ]}
    >
      {reviews.map((review) => (
        <ReviewRow key={review.id} review={review} onNotice={onNotice} />
      ))}
    </DataTable>
  )
}

function readFilters(params: URLSearchParams): AdminReviewFilters {
  const value = (key: string) => params.get(key)?.trim() ?? ''
  return { q: value('q'), status: value('status'), page: readPage(params) }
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
      <td data-layout="primary" data-title="Khách">
        {author.fullName}
        <span className="block text-xs text-neutral-500">{author.email}</span>
      </td>
      <td data-layout="full" data-title="Sản phẩm">
        <Link to={productDetailPath(product.slug)} className="font-medium hover:text-neutral-500">
          {product.name}
        </Link>
      </td>
      <td
        data-layout="full"
        data-title="Đánh giá"
        className={`max-w-md ${review.isHidden ? 'text-neutral-500' : ''}`}
      >
        <Stars value={review.rating} />
        {/* Dạng chữ, không render HTML của khách */}
        {review.comment && <p className="whitespace-pre-line wrap-anywhere">{review.comment}</p>}
      </td>
      <td data-layout="full" data-title="Trạng thái">
        {review.isHidden ? <Tag tone="plain">Đã ẩn</Tag> : <Tag tone="positive">Đang hiện</Tag>}
      </td>
      <td data-layout="actions" className="text-right">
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
