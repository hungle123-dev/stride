import { Link, useSearchParams, type SetURLSearchParams } from 'react-router'
import { useAdminProducts } from './use-admin-products.ts'
import { GENDER_LABELS } from '../../shared/labels.ts'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { Pagination } from '../../shared/ui/pagination.tsx'
import { withParam } from '../../shared/url-params.ts'

/** `/admin/san-pham?q&page` (WEB-14): có cả sản phẩm đang ẩn, mới tạo trước. */
export function AdminProductsPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const page = Math.max(1, Number.parseInt(params.get('page') ?? '1', 10) || 1)
  const products = useAdminProducts(q, page)

  return (
    <section className="space-y-6">
      <title>Sản phẩm | Quản trị Stride</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Sản phẩm</h1>
        <Link
          to="/admin/san-pham/moi"
          className="rounded bg-neutral-900 px-4 py-2 text-sm text-white"
        >
          Thêm sản phẩm
        </Link>
      </div>
      <SearchForm key={q} q={q} params={params} setParams={setParams} />
      {products.isPending ? (
        <p>Đang tải…</p>
      ) : products.isError ? (
        <ErrorMessage what="sản phẩm" error={products.error} />
      ) : products.data.meta.total === 0 ? (
        <p>Không có sản phẩm nào{q && ` khớp "${q}"`}.</p>
      ) : (
        <>
          <table className="w-full border-collapse bg-white text-left text-sm">
            <thead>
              <tr className="border-b border-neutral-200">
                <th className="p-3">Tên</th>
                <th className="hidden p-3 sm:table-cell">Danh mục</th>
                <th className="hidden p-3 sm:table-cell">Giới tính</th>
                <th className="p-3">Phối màu</th>
                <th className="p-3">Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {products.data.data.map((product) => (
                <tr key={product.id} className="border-b border-neutral-100">
                  <td className="p-3">
                    <Link to={`/admin/san-pham/${product.id}`} className="font-medium underline">
                      {product.name}
                    </Link>
                    <span className="block text-xs text-neutral-500">{product.slug}</span>
                  </td>
                  <td className="hidden p-3 sm:table-cell">{product.category.name}</td>
                  <td className="hidden p-3 sm:table-cell">{GENDER_LABELS[product.gender]}</td>
                  <td className="p-3">{product.colorwayCount}</td>
                  <td className="p-3">
                    {product.isActive ? (
                      'Đang bán'
                    ) : (
                      <span className="rounded bg-neutral-200 px-2 py-0.5 text-xs font-medium">
                        Đang ẩn
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <Pagination params={params} page={page} totalPages={products.data.meta.totalPages} />
        </>
      )}
    </section>
  )
}

function SearchForm({
  q,
  params,
  setParams,
}: {
  q: string
  params: URLSearchParams
  setParams: SetURLSearchParams
}) {
  return (
    <form
      role="search"
      className="flex gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        const value = String(new FormData(event.currentTarget).get('q') ?? '').trim()
        // withParam bỏ `page`: tìm mới thì về trang 1
        setParams(withParam(params, 'q', value))
      }}
    >
      <label htmlFor="admin-product-q" className="sr-only">
        Tìm theo tên hoặc slug
      </label>
      <input
        id="admin-product-q"
        name="q"
        type="search"
        defaultValue={q}
        placeholder="Tìm theo tên hoặc slug"
        className="w-full max-w-sm rounded border border-neutral-300 px-3 py-2 text-sm"
      />
      <button type="submit" className="rounded border border-neutral-300 px-4 py-2 text-sm">
        Tìm
      </button>
    </form>
  )
}
