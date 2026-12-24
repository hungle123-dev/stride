import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { SORT_OPTIONS } from '../../shared/labels.ts'
import { Button } from '../../shared/ui/button.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { Icon } from '../../shared/ui/icon.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { Pagination } from '../../shared/ui/pagination.tsx'
import { withParam } from '../../shared/url-params.ts'
import { ActiveFilters } from './active-filters.tsx'
import { FilterSidebar, type SetParams } from './filter-sidebar.tsx'
import { apiQuery, clearFilters, facetQuery, toggleValue, type MultiKey } from './listing-params.ts'
import { ProductCard } from './product-card.tsx'
import { useFacets, useProducts } from './use-products.ts'

const TOOL = 'inline-flex h-11 items-center gap-2 font-medium hover:text-neutral-500'

/** Trang danh sách (WEB-02). Mọi bộ lọc nằm trên URL, nên tải lại, chia sẻ và Back đều đúng. */
export function ProductListPage() {
  const [params, setParams] = useSearchParams()
  const products = useProducts(apiQuery(params))
  const facets = useFacets(facetQuery(params))
  const q = params.get('q') ?? ''
  // Màn hẹp: bộ lọc gập lại để sản phẩm hiện ngay, và số đếm tải xong không đẩy lưới xuống (CLS).
  // Màn rộng: bộ lọc mở sẵn, khách ẩn đi để lưới rộng hơn
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filtersHidden, setFiltersHidden] = useState(false)

  const onToggle = (key: MultiKey, value: string) => setParams(toggleValue(params, key, value))
  const onSet: SetParams = (changes) =>
    setParams(
      Object.entries(changes).reduce((next, [key, value]) => withParam(next, key, value), params),
    )

  return (
    <section aria-labelledby="list-title">
      <title>Sản phẩm | Stride</title>
      <div className="sticky top-0 z-10 -mx-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 bg-white px-6 pb-4 lg:-mx-12 lg:px-12">
        <div className="flex items-baseline gap-2">
          <h1 id="list-title" className="text-2xl font-medium">
            {q ? `Kết quả cho "${q}"` : 'Sản phẩm'}
          </h1>
          {/* Luôn có dòng này để chỗ của nó không xuất hiện sau khi tải (CLS) */}
          <p className="text-neutral-500" aria-live="polite">
            {products.data ? `${products.data.meta.total} kết quả` : '\u00a0'}
          </p>
        </div>
        <div className="flex items-center gap-6">
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="filter-panel"
            onClick={() => setFiltersOpen((open) => !open)}
            className={`${TOOL} md:hidden`}
          >
            Bộ lọc
            <Icon name="chevron-down" className="size-5" />
          </button>
          <button
            type="button"
            aria-controls="filter-panel"
            onClick={() => setFiltersHidden((hidden) => !hidden)}
            className={`${TOOL} hidden md:inline-flex`}
          >
            {filtersHidden ? 'Hiện bộ lọc' : 'Ẩn bộ lọc'}
          </button>
          <label className="flex items-center gap-2 font-medium">
            Sắp xếp
            <select
              value={params.get('sort') ?? 'featured'}
              onChange={(event) =>
                onSet({ sort: event.target.value === 'featured' ? '' : event.target.value })
              }
              className="h-11 cursor-pointer bg-transparent font-medium"
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className={`grid gap-9 ${filtersHidden ? '' : 'md:grid-cols-[15rem_1fr]'}`}>
        <div
          id="filter-panel"
          className={`${filtersOpen ? '' : 'hidden'} ${filtersHidden ? 'md:hidden' : 'md:block'}`}
        >
          <FilterSidebar params={params} facets={facets.data} onToggle={onToggle} onSet={onSet} />
        </div>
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
