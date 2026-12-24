import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Button } from '@/components/ui/button.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { Icon } from '@/components/ui/icon.tsx'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { Pagination } from '@/components/ui/pagination.tsx'
import {
  activeFilterCount,
  ActiveFilters,
  apiQuery,
  clearFilters,
  facetQuery,
  FilterSidebar,
  listingTitle,
  ProductCard,
  toggleValue,
  useCategories,
  useFacets,
  useProducts,
  type MultiKey,
  type SetParams,
} from '@/features/catalog/index.ts'
import { SORT_OPTIONS } from '@/utils/labels.ts'
import { withParam } from '@/utils/url-params.ts'
import { FilterPanel } from './filter-panel.tsx'

/** `inline`: một dòng trên thanh công cụ; `stacked`: trong tấm bộ lọc ở màn hẹp. */
type SortLook = 'inline' | 'stacked'

function SortField({
  look,
  value,
  onChange,
}: {
  look: SortLook
  value: string
  onChange: (value: string) => void
}) {
  if (look === 'stacked') {
    return (
      <fieldset className="space-y-3">
        <legend className="mb-4 font-medium">Sắp xếp theo</legend>
        {SORT_OPTIONS.map((option) => (
          <label key={option.value} className="flex cursor-pointer items-center gap-3">
            <input
              type="radio"
              name="sort"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
              className="size-5 accent-ink"
            />
            {option.label}
          </label>
        ))}
      </fieldset>
    )
  }
  return (
    <label className="flex items-center gap-2 font-medium">
      Sắp xếp theo
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-11 cursor-pointer bg-transparent font-medium"
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  )
}

function Breadcrumb({ crumbs }: { crumbs: ReturnType<typeof listingTitle>['crumbs'] }) {
  return (
    <nav aria-label="Đường dẫn" className="pb-1 text-sm text-neutral-500">
      <ol className="flex flex-wrap">
        {[{ label: 'Trang chủ', to: '/' }, ...crumbs].map(({ label, to }, index) => (
          <li key={to}>
            {index > 0 && <span aria-hidden="true">&nbsp;/&nbsp;</span>}
            <Link to={to} className="hover:text-ink">
              {label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  )
}

/** Trang danh sách (WEB-02). Mọi bộ lọc nằm trên URL, nên tải lại, chia sẻ và Back đều đúng. */
export function ProductListPage() {
  const [params, setParams] = useSearchParams()
  const products = useProducts(apiQuery(params))
  const facets = useFacets(facetQuery(params))
  const { title, crumbs } = listingTitle(params, useCategories().data ?? [])
  const filterCount = activeFilterCount(params)
  const total = products.data?.meta.total
  // Màn hẹp: bộ lọc nằm trong tấm phủ, nên sản phẩm hiện ngay và số đếm không đẩy lưới xuống (CLS).
  // Màn rộng: bộ lọc mở sẵn, khách ẩn đi để lưới rộng hơn
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filtersHidden, setFiltersHidden] = useState(false)

  const onToggle = (key: MultiKey, value: string) => setParams(toggleValue(params, key, value))
  const onSet: SetParams = (changes) =>
    setParams(
      Object.entries(changes).reduce((next, [key, value]) => withParam(next, key, value), params),
    )

  const sort = (look: SortLook) => (
    <SortField
      look={look}
      value={params.get('sort') ?? 'featured'}
      onChange={(value) => onSet({ sort: value === 'featured' ? '' : value })}
    />
  )

  return (
    <section aria-labelledby="list-title">
      <title>{`${title} | Stride`}</title>
      {/* Xét theo URL, không chờ cây danh mục: dòng này hiện muộn sẽ đẩy lưới xuống (CLS) */}
      {(params.has('gender') || params.has('category')) && <Breadcrumb crumbs={crumbs} />}
      <div className="sticky top-0 z-10 -mx-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-white px-6 pb-4 lg:-mx-12 lg:px-12">
        <div className="flex items-baseline gap-2">
          <h1 id="list-title" className="text-2xl font-medium">
            {title}
          </h1>
          {/* Luôn có dòng này để chỗ của nó không xuất hiện sau khi tải (CLS) */}
          <p className="text-neutral-500" aria-live="polite">
            {total === undefined ? '\u00a0' : `${total} kết quả`}
          </p>
        </div>
        <button
          type="button"
          aria-expanded={filtersOpen}
          aria-controls="filter-panel"
          onClick={() => setFiltersOpen(true)}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-neutral-300 px-4 text-sm font-medium hover:border-ink md:hidden"
        >
          Lọc & sắp xếp{filterCount > 0 && ` (${filterCount})`}
          <Icon name="filter" className="size-5" />
        </button>
        <div className="hidden items-center gap-6 md:flex">
          <button
            type="button"
            aria-controls="filter-panel"
            onClick={() => setFiltersHidden((hidden) => !hidden)}
            className="inline-flex h-11 items-center gap-2 font-medium hover:text-neutral-500"
          >
            {filtersHidden ? 'Hiện bộ lọc' : 'Ẩn bộ lọc'}
            <Icon name="filter" className="size-5" />
          </button>
          {sort('inline')}
        </div>
      </div>

      <div className={`grid gap-9 ${filtersHidden ? '' : 'md:grid-cols-[15rem_1fr]'}`}>
        <FilterPanel
          id="filter-panel"
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          onClear={() => setParams(clearFilters(params))}
          total={total}
          hiddenOnWide={filtersHidden}
          sort={sort('stacked')}
        >
          <FilterSidebar params={params} facets={facets.data} onToggle={onToggle} onSet={onSet} />
        </FilterPanel>
        <div aria-busy={products.isFetching} className="min-w-0">
          <ActiveFilters params={params} facets={facets.data} onChange={setParams} />
          {/* Thẻ sản phẩm dùng h3: cần một h2 để thứ bậc tiêu đề không nhảy cóc (NFR-06) */}
          <h2 className="sr-only">Danh sách sản phẩm</h2>
          {products.isPending && <LoadingMessage what="sản phẩm" />}
          {products.isError && <ErrorMessage what="sản phẩm" error={products.error} />}
          {products.data?.data.length === 0 && (
            <div className="rounded-xl bg-neutral-100 px-6 py-9 text-center">
              <p className="mb-4 font-medium">Không có sản phẩm nào khớp bộ lọc.</p>
              <Button variant="secondary" size="sm" onClick={() => setParams(clearFilters(params))}>
                Xoá bộ lọc
              </Button>
            </div>
          )}
          {products.data && products.data.data.length > 0 && (
            <ul className="grid grid-cols-2 gap-x-3 gap-y-9 lg:grid-cols-3">
              {products.data.data.map((card) => (
                <li key={card.styleCode}>
                  <ProductCard card={card} />
                </li>
              ))}
            </ul>
          )}
          {products.data && (
            <Pagination
              params={params}
              page={products.data.meta.page}
              totalPages={products.data.meta.totalPages}
            />
          )}
        </div>
      </div>
    </section>
  )
}
