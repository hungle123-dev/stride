import { useSearchParams } from 'react-router'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { FilterBar } from '@/components/forms/filter-bar.tsx'
import { InlineSelect } from '@/components/forms/inline-select.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { StockTable, useSkus } from '@/features/admin/index.ts'
import { readPage } from '@/utils/url-params.ts'

const STOCK_FILTERS = [
  { value: '', label: 'Tất cả SKU' },
  { value: 'low', label: 'Sắp hết (≤ 3)' },
  { value: 'out', label: 'Hết hàng' },
]

/** `/admin/ton-kho?q&stock&page` (WEB-15, FR-ADM-04, FR-ADM-10): tồn mọi size, ít nhất trước. */
export function AdminStockPage() {
  const [params] = useSearchParams()
  const stock = params.get('stock') ?? ''
  const filters = { q: params.get('q')?.trim() ?? '', stock, page: readPage(params) }
  const rows = useSkus(filters)

  return (
    <section className="space-y-6">
      <title>Tồn kho | Quản trị Stride</title>
      <PageHeading title="Tồn kho" subtitle={rows.data && `${rows.data.meta.total} biến thể`} />
      <StockFilters q={filters.q} stock={stock} />
      {rows.isPending ? (
        <LoadingMessage />
      ) : rows.isError ? (
        <ErrorMessage what="tồn kho" error={rows.error} />
      ) : rows.data.meta.total === 0 ? (
        <EmptyState icon="box" title="Không có size nào khớp" />
      ) : (
        <>
          <StockTable skus={rows.data.data} />
          <Pagination params={params} page={filters.page} totalPages={rows.data.meta.totalPages} />
        </>
      )}
    </section>
  )
}

function StockFilters({ q, stock }: { q: string; stock: string }) {
  const [params, setParams] = useSearchParams()
  return (
    <FilterBar
      key={params.toString()}
      label="Lọc tồn kho"
      search={{
        name: 'q',
        placeholder: 'Tên, màu hoặc mã style',
        label: 'Tìm theo tên, màu hoặc mã style',
        defaultValue: q,
      }}
      onApply={setParams}
    >
      <InlineSelect label="Lọc theo tồn" name="stock" defaultValue={stock}>
        {STOCK_FILTERS.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </InlineSelect>
    </FilterBar>
  )
}
