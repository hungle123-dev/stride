import { Button } from '@/components/actions/button.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { ProductCard, type useProducts } from '@/features/catalog/index.ts'

interface ProductResultsProps {
  products: ReturnType<typeof useProducts>
  params: URLSearchParams
  onClearFilters: () => void
}

/** Lưới sản phẩm và phân trang, hoặc lý do chưa có gì để hiện. */
export function ProductResults({ products, params, onClearFilters }: ProductResultsProps) {
  if (products.isPending) return <LoadingMessage what="sản phẩm" />
  if (products.isError) return <ErrorMessage what="sản phẩm" error={products.error} />
  const { data: cards, meta } = products.data
  if (cards.length === 0) return <NoResults onClearFilters={onClearFilters} />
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

function NoResults({ onClearFilters }: { onClearFilters: () => void }) {
  return (
    <div className="rounded-xl bg-neutral-100 px-6 py-9 text-center">
      <p className="mb-4 font-medium">Không có sản phẩm nào khớp bộ lọc.</p>
      <Button variant="secondary" size="sm" onClick={onClearFilters}>
        Xoá bộ lọc
      </Button>
    </div>
  )
}
