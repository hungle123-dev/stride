import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Button } from '@/components/actions/button.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import {
  activeFilterCount,
  ProductCard,
  productListPath,
  type useProducts,
} from '@/features/catalog/index.ts'
import { ApiError } from '@/lib/api-client.ts'

interface ProductResultsProps {
  products: ReturnType<typeof useProducts>
  params: URLSearchParams
  onClearFilters: () => void
}

/** Lưới sản phẩm và phân trang, hoặc lý do chưa có gì để hiện. */
export function ProductResults({ products, params, onClearFilters }: ProductResultsProps) {
  const q = params.get('q')?.trim()
  // FR-CAT-06: API nhận từ 2 ký tự; nói ra thay vì để thành trang lỗi
  if (q?.length === 1) return <Empty text="Gõ ít nhất 2 ký tự để tìm." />
  if (products.isPending) return <LoadingMessage what="sản phẩm" />
  if (products.isLoadingError) {
    // Đường dẫn gõ tay hay cũ mang giá trị API không nhận
    if (!isInvalid(products.error)) {
      return <ErrorMessage what="sản phẩm" error={products.error} />
    }
    return <Empty text="Bộ lọc trên đường dẫn không hợp lệ." onClear={onClearFilters} />
  }
  const { data: cards, meta } = products.data
  // ?page=99 (gõ tay, link cũ): để `Pagination` đưa về trang cuối thay vì báo không có gì
  if (cards.length === 0 && meta.totalPages > 0 && meta.page > meta.totalPages) {
    return <Pagination params={params} page={meta.page} totalPages={meta.totalPages} />
  }
  if (cards.length === 0) {
    if (q && activeFilterCount(params) === 0) {
      return <Empty text={`Không tìm thấy sản phẩm nào cho “${q}”.`} />
    }
    return <Empty text="Không có sản phẩm nào khớp bộ lọc." onClear={onClearFilters} />
  }
  return (
    <>
      <ul className="grid grid-cols-2 gap-x-3.5 gap-y-8 lg:grid-cols-3">
        {cards.map((card, index) => (
          <li key={card.styleCode}>
            {/* Hai thẻ đầu nằm ngay màn hình điện thoại */}
            <ProductCard card={card} priority={index < 2} />
          </li>
        ))}
      </ul>
      <Pagination params={params} page={meta.page} totalPages={meta.totalPages} />
    </>
  )
}

const isInvalid = (error: Error) => error instanceof ApiError && error.code === 'VALIDATION_ERROR'

/** Không có `onClear` thì không có bộ lọc để xoá: lối ra là xem mọi sản phẩm. */
function Empty({ text, onClear }: { text: string; onClear?: () => void }) {
  return (
    <div className="rounded-xl bg-neutral-100 px-6 py-9 text-center">
      <p className="mb-4 font-medium wrap-anywhere">{text}</p>
      {onClear ? (
        <Button variant="secondary" size="sm" onClick={onClear}>
          Xoá bộ lọc
        </Button>
      ) : (
        <ButtonLink to={productListPath()} variant="secondary" size="sm">
          Xem tất cả sản phẩm
        </ButtonLink>
      )}
    </div>
  )
}
