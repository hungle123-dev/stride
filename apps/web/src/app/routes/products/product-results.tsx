import { ButtonLink } from '@/components/ui/button-link.tsx'
import { Button } from '@/components/ui/button.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { Pagination } from '@/components/ui/pagination.tsx'
import {
  activeFilterCount,
  ProductCard,
  productListPath,
  type useProducts,
} from '@/features/catalog/index.ts'

interface ProductResultsProps {
  products: ReturnType<typeof useProducts>
  params: URLSearchParams
  onClearFilters: () => void
}

const GRID = 'grid grid-cols-2 gap-x-3 gap-y-9 lg:grid-cols-3'

/** Lưới sản phẩm và phân trang, hoặc lý do chưa có gì để hiện. */
export function ProductResults({ products, params, onClearFilters }: ProductResultsProps) {
  if (products.isPending) return <GridSkeleton />
  if (products.isError) return <ErrorMessage what="sản phẩm" error={products.error} />
  const { data: cards, meta } = products.data
  if (cards.length === 0) return <NoResults params={params} onClearFilters={onClearFilters} />
  return (
    <>
      {/* Chờ trang hay bộ lọc mới thì lưới cũ mờ đi: khách biết cú bấm đã nhận */}
      <ul
        className={`${GRID} motion-safe:transition-opacity ${products.isPlaceholderData ? 'opacity-50' : ''}`}
      >
        {cards.map((card) => (
          <li key={card.styleCode}>
            <ProductCard card={card} />
          </li>
        ))}
      </ul>
      <Pagination params={params} page={meta.page} totalPages={meta.totalPages} />
    </>
  )
}

/** Ô xám cùng cỡ thẻ sản phẩm, để tải xong trang không nhảy. */
function GridSkeleton() {
  return (
    <div aria-busy="true">
      <p className="sr-only">Đang tải sản phẩm…</p>
      <div aria-hidden="true" className={GRID}>
        {[1, 2, 3, 4, 5, 6].map((slot) => (
          <div key={slot}>
            <div className="aspect-square bg-neutral-100" />
            <div className="mt-3 h-5 w-3/4 bg-neutral-100" />
            <div className="mt-2 h-5 w-1/3 bg-neutral-100" />
          </div>
        ))}
      </div>
    </div>
  )
}

interface NoResultsProps {
  params: URLSearchParams
  onClearFilters: () => void
}

/** Nói đúng lý do không có gì (từ khoá hay bộ lọc) và cho lối đi tiếp. */
function NoResults({ params, onClearFilters }: NoResultsProps) {
  const q = params.get('q')
  return (
    <div className="space-y-4 rounded-xl bg-neutral-100 px-6 py-9 text-center">
      <p className="font-medium">
        {q ? `Không tìm thấy sản phẩm nào cho "${q}".` : 'Không có sản phẩm nào khớp bộ lọc.'}
      </p>
      {q && <p className="text-neutral-600">Thử từ ngắn hơn, ví dụ "giày" hoặc "áo".</p>}
      <div className="flex flex-wrap justify-center gap-3">
        {activeFilterCount(params) > 0 && (
          <Button variant="secondary" size="sm" onClick={onClearFilters}>
            Xoá bộ lọc
          </Button>
        )}
        <ButtonLink to={productListPath()} variant="secondary" size="sm">
          Xem tất cả sản phẩm
        </ButtonLink>
      </div>
    </div>
  )
}
