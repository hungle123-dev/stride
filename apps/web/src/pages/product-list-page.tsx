import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { ErrorMessage } from '../components/ui/error-message.tsx'
import { FilterSidebar } from '../components/catalog/filter-sidebar.tsx'
import { Pagination } from '../components/ui/pagination.tsx'
import { ProductCard } from '../components/catalog/product-card.tsx'
import { useFacets, useProducts } from '../hooks/use-products.ts'
import { SORT_OPTIONS } from '../lib/labels.ts'
import {
  apiQuery,
  facetQuery,
  toggleValue,
  withParam,
  type MultiKey,
} from '../lib/listing-params.ts'

function SearchForm({ initial, onSearch }: { initial: string; onSearch: (q: string) => void }) {
  const [tooShort, setTooShort] = useState(false)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const q = String(new FormData(event.currentTarget).get('q') ?? '').trim()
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
        className="w-full border border-neutral-300 px-3 py-2 sm:w-72"
      />
      <button type="submit" className="bg-neutral-900 px-4 py-2 text-white">
        Tìm
      </button>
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
          {products.data && (
            <p className="text-sm text-neutral-600" aria-live="polite">
              {products.data.meta.total} kết quả
            </p>
          )}
        </div>
        <SearchForm key={q} initial={q} onSearch={(value) => onSet('q', value)} />
        <label className="flex items-center gap-2 text-sm">
          Sắp xếp
          <select
            value={params.get('sort') ?? 'featured'}
            onChange={(event) =>
              onSet('sort', event.target.value === 'featured' ? '' : event.target.value)
            }
            className="border border-neutral-300 px-2 py-1"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-8 md:grid-cols-[16rem_1fr]">
        <FilterSidebar params={params} facets={facets.data} onToggle={onToggle} onSet={onSet} />
        <div aria-busy={products.isFetching}>
          {products.isPending && <p>Đang tải sản phẩm…</p>}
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
