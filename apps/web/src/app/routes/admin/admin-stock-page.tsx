import { useSearchParams } from 'react-router'
import { Button } from '@/components/actions/button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { InlineSelect } from '@/components/forms/inline-select.tsx'
import { TextInput } from '@/components/forms/text-input.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { StockTable, useSkus } from '@/features/admin/index.ts'
import { readText } from '@/utils/form-data.ts'
import { readPage, withParam } from '@/utils/url-params.ts'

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
        <p>Không có size nào khớp.</p>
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
    <div className="flex flex-wrap gap-3">
      <form
        role="search"
        key={q}
        className="flex min-w-0 basis-full gap-3 sm:flex-1"
        onSubmit={(event) => {
          event.preventDefault()
          setParams(withParam(params, 'q', readText(new FormData(event.currentTarget), 'q')))
        }}
      >
        <TextInput
          type="search"
          autoComplete="off"
          name="q"
          aria-label="Tìm theo tên, màu hoặc mã style"
          placeholder="Tên, màu hoặc mã style"
          defaultValue={q}
          className="min-w-0 flex-1"
        />
        <Button type="submit" variant="secondary">
          <Icon name="search" className="mr-2 size-4" />
          Tìm
        </Button>
      </form>
      <InlineSelect
        label="Lọc theo tồn"
        value={stock}
        onChange={(event) => setParams(withParam(params, 'stock', event.target.value))}
      >
        {STOCK_FILTERS.map(({ value, label }) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </InlineSelect>
    </div>
  )
}
