import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { readText } from '../../shared/form-data.ts'
import { SORT_OPTIONS } from '../../shared/labels.ts'
import { Button } from '../../shared/ui/button.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { Pagination } from '../../shared/ui/pagination.tsx'
import { withParam } from '../../shared/url-params.ts'
import { FilterSidebar } from './filter-sidebar.tsx'
import { apiQuery, facetQuery, toggleValue, type MultiKey } from './listing-params.ts'
import { ProductCard } from './product-card.tsx'
import { useFacets, useProducts } from './use-products.ts'

function SearchForm({ initial, onSearch }: { initial: string; onSearch: (q: string) => void }) {
  const [tooShort, setTooShort] = useState(false)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const q = readText(new FormData(event.currentTarget), 'q')
    // FR-CAT-06: từ khoá 2–100 ký tự; rỗng nghĩa là bỏ tìm kiếm
    setTooShort(q.length === 1)
    if (q.length !== 1) onSearch(q)
  }
  return (
    <form role="search" onSubmit={submit} className="flex gap-2">
      <label htmlFor="product-search" className="sr-only">
        Tìm sản phẩm
      </label>
      <input
        id="product-search"
        name="q"
        type="search"
        maxLength={100}
        defaultValue={initial}
        placeholder="Tìm sản phẩm"
        aria-describedby={tooShort ? 'search-hint' : undefined}
        className="w-full rounded border border-neutral-300 px-3 py-2 sm:w-72"
      />
      <Button type="submit">Tìm</Button>
      {tooShort && (
        <p id="search-hint" role="status" className="self-center text-sm text-red-700">
          Nhập ít nhất 2 ký tự
        </p>
      )}
    </form>
  )
}

/** Trang danh sách (WEB-02). Mọi bộ lọc nằm trên URL, nên tải lại, chia sẻ và Back đều đúng. */
export function ProductListPage() {
  const [params, setParams] = useSearchParams()
  const products = useProducts(apiQuery(params))
  const facets = useFacets(facetQuery(params))
  const q = params.get('q') ?? ''
  // Màn hẹp: bộ lọc gập lại để sản phẩm hiện ngay, và số đếm tải xong không đẩy lưới xuống (CLS)
  const [filtersOpen, setFiltersOpen] = useState(false)

  const onToggle = (key: MultiKey, value: string) => setParams(toggleValue(params, key, value))
  const onSet = (key: string, value: string) => setParams(withParam(params, key, value))

  return (
    <section aria-labelledby="list-title" className="space-y-6">
      <title>Sản phẩm | Stride</title>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 id="list-title" className="text-2xl font-bold">
            {q ? `Kết quả cho "${q}"` : 'Sản phẩm'}
          </h1>
          {/* Luôn có dòng này để chỗ của nó không xuất hiện sau khi tải (CLS) */}
          <p className="text-sm text-neutral-600" aria-live="polite">
            {products.data ? `${products.data.meta.total} kết quả` : '\u00a0'}
          </p>
        </div>
        <SearchForm key={q} initial={q} onSearch={(value) => onSet('q', value)} />
        <label className="flex items-center gap-2 text-sm">
          Sắp xếp
          <select
            value={params.get('sort') ?? 'featured'}
            onChange={(event) =>
              onSet('sort', event.target.value === 'featured' ? '' : event.target.value)
            }
            className="rounded border border-neutral-300 px-2 py-1"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Button
        variant="secondary"
        aria-expanded={filtersOpen}
        aria-controls="filter-panel"
        onClick={() => setFiltersOpen((open) => !open)}
        className="md:hidden"
      >
        Bộ lọc
      </Button>
      <div className="grid gap-8 md:grid-cols-[16rem_1fr]">
        <div id="filter-panel" className={filtersOpen ? '' : 'hidden md:block'}>
          <FilterSidebar params={params} facets={facets.data} onToggle={onToggle} onSet={onSet} />
        </div>
        <div aria-busy={products.isFetching}>
          {/* Thẻ sản phẩm dùng h3: cần một h2 để thứ bậc tiêu đề không nhảy cóc (NFR-06) */}
          <h2 className="sr-only">Danh sách sản phẩm</h2>
          {products.isPending && <LoadingMessage what="sản phẩm" />}
          {products.isError && <ErrorMessage what="sản phẩm" error={products.error} />}
          {products.data?.data.length === 0 && <p>Không có sản phẩm nào khớp bộ lọc.</p>}
          {products.data && products.data.data.length > 0 && (
            <ul className="grid grid-cols-2 gap-x-4 gap-y-8 lg:grid-cols-3">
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
