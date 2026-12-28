import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { ListingTabs } from '@/app/routes/products/listing-tabs.tsx'
import {
  activeFilterCount,
  ActiveFilters,
  apiQuery,
  clearFilters,
  facetQuery,
  FilterSidebar,
  listingTitle,
  toggleValue,
  useCategories,
  useFacets,
  useProducts,
  type SetParams,
} from '@/features/catalog/index.ts'
import { withParam } from '@/utils/url-params.ts'
import { FilterPanel } from './filter-panel.tsx'
import { ListingBreadcrumb } from './listing-breadcrumb.tsx'
import { ListingToolbar } from './listing-toolbar.tsx'
import { ProductResults } from './product-results.tsx'
import { SortRadios } from './sort-radios.tsx'

const DEFAULT_SORT = 'featured'

/** Trang danh sách (WEB-02). Mọi bộ lọc nằm trên URL, nên tải lại, chia sẻ và Back đều đúng. */
export function ProductListPage() {
  const { params, setParams, set, clear, sort } = useListingParams()
  const products = useProducts(apiQuery(params))
  const facets = useFacets(facetQuery(params)).data
  const { title, crumbs } = listingTitle(params, useCategories().data ?? [])
  const total = products.data?.meta.total
  // Màn hẹp: bộ lọc nằm trong tấm phủ, nên sản phẩm hiện ngay và số đếm không đẩy lưới xuống (CLS).
  // Màn rộng: bộ lọc mở sẵn, khách ẩn đi để lưới rộng hơn
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filtersHidden, setFiltersHidden] = useState(false)

  return (
    <section aria-labelledby="list-title">
      <title>{`${title} | Stride`}</title>
      {/* Xét theo URL, không chờ cây danh mục: dòng này hiện muộn sẽ đẩy lưới xuống (CLS) */}
      {(params.has('gender') || params.has('category')) && <ListingBreadcrumb crumbs={crumbs} />}
      <ListingToolbar
        title={title}
        total={total}
        filterCount={activeFilterCount(params)}
        filtersOpen={filtersOpen}
        onOpenFilters={() => setFiltersOpen(true)}
        filtersHidden={filtersHidden}
        onToggleFilters={() => setFiltersHidden((hidden) => !hidden)}
        sort={sort}
      />
      <ListingTabs params={params} />
      <div className={`grid gap-8 ${filtersHidden ? '' : 'md:grid-cols-[12.5rem_1fr]'}`}>
        <FilterPanel
          id="filter-panel"
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          onClear={clear}
          total={total}
          hiddenOnWide={filtersHidden}
          sort={<SortRadios {...sort} />}
        >
          <FilterSidebar
            params={params}
            facets={facets}
            onToggle={(key, value) =>
              setParams(toggleValue(params, key, value), { preventScrollReset: true })
            }
            onSet={set}
          />
        </FilterPanel>
        <div aria-busy={products.isFetching} className="min-w-0">
          <ActiveFilters
            params={params}
            onChange={(next) => setParams(next, { preventScrollReset: true })}
          />
          {/* Thẻ sản phẩm dùng h3: cần một h2 để thứ bậc tiêu đề không nhảy cóc (NFR-06) */}
          <h2 className="sr-only">Danh sách sản phẩm</h2>
          <ProductResults products={products} params={params} onClearFilters={clear} />
        </div>
      </div>
    </section>
  )
}

/** Bộ lọc và cách sắp xếp trên URL, cùng các cách đổi chúng. */
function useListingParams() {
  const [params, setParams] = useSearchParams()
  // Lọc, sắp xếp thì giữ vị trí cuộn và focus
  const stay = { preventScrollReset: true }
  const set: SetParams = (changes) =>
    setParams(
      Object.entries(changes).reduce((next, [key, value]) => withParam(next, key, value), params),
      stay,
    )
  const clear = () => setParams(clearFilters(params), stay)
  const sort = {
    value: params.get('sort') ?? DEFAULT_SORT,
    onChange: (value: string) => set({ sort: value === DEFAULT_SORT ? '' : value }),
  }
  return { params, setParams, set, clear, sort }
}
