import { Link, useSearchParams, type SetURLSearchParams } from 'react-router'
import { readText } from '../../shared/form-data.ts'
import { GENDER_LABELS } from '../../shared/labels.ts'
import { ButtonLink } from '../../shared/ui/button-link.tsx'
import { Button } from '../../shared/ui/button.tsx'
import { DataTable } from '../../shared/ui/data-table.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { Pagination } from '../../shared/ui/pagination.tsx'
import { Tag } from '../../shared/ui/tag.tsx'
import { readPage, withParam } from '../../shared/url-params.ts'
import { useAdminProducts } from './use-admin-products.ts'

/** `/admin/san-pham?q&page` (WEB-14): có cả sản phẩm đang ẩn, mới tạo trước. */
export function AdminProductsPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const page = readPage(params)
  const products = useAdminProducts(q, page)

  return (
    <section className="space-y-6">
      <title>Sản phẩm | Quản trị Stride</title>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">Sản phẩm</h1>
        <ButtonLink to="/admin/san-pham/moi">Thêm sản phẩm</ButtonLink>
      </div>
      <SearchForm key={q} q={q} params={params} setParams={setParams} />
      {products.isPending ? (
        <LoadingMessage />
      ) : products.isError ? (
        <ErrorMessage what="sản phẩm" error={products.error} />
      ) : products.data.meta.total === 0 ? (
        <p>Không có sản phẩm nào{q && ` khớp "${q}"`}.</p>
      ) : (
        <>
          <DataTable
            columns={[
              { label: 'Tên' },
              { label: 'Danh mục', wideOnly: true },
              { label: 'Giới tính', wideOnly: true },
              { label: 'Phối màu' },
              { label: 'Trạng thái' },
            ]}
          >
            {products.data.data.map((product) => (
              <tr key={product.id}>
                <td>
                  <Link to={`/admin/san-pham/${product.id}`} className="font-medium underline">
                    {product.name}
                  </Link>
                  <span className="block text-xs text-neutral-500">{product.slug}</span>
                </td>
                <td className="hidden sm:table-cell">{product.category.name}</td>
                <td className="hidden sm:table-cell">{GENDER_LABELS[product.gender]}</td>
                <td>{product.colorwayCount}</td>
                <td>{product.isActive ? 'Đang bán' : <Tag>Đang ẩn</Tag>}</td>
              </tr>
            ))}
          </DataTable>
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
        const value = readText(new FormData(event.currentTarget), 'q')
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
      <Button type="submit" variant="secondary">
        Tìm
      </Button>
    </form>
  )
}
