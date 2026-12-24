import { Link, useSearchParams, type SetURLSearchParams } from 'react-router'
import { ButtonLink } from '@/components/ui/button-link.tsx'
import { Button } from '@/components/ui/button.tsx'
import { DataTable } from '@/components/ui/data-table.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { FIELD_CLASS } from '@/components/ui/field-class.ts'
import { Icon } from '@/components/ui/icon.tsx'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { PageHeading } from '@/components/ui/page-heading.tsx'
import { Pagination } from '@/components/ui/pagination.tsx'
import { Tag } from '@/components/ui/tag.tsx'
import { useAdminProducts } from '@/features/admin/index.ts'
import { readText } from '@/utils/form-data.ts'
import { GENDER_LABELS } from '@/utils/labels.ts'
import { readPage, withParam } from '@/utils/url-params.ts'

/** `/admin/san-pham?q&page` (WEB-14): có cả sản phẩm đang ẩn, mới tạo trước. */
export function AdminProductsPage() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const page = readPage(params)
  const products = useAdminProducts(q, page)

  return (
    <section className="space-y-6">
      <title>Sản phẩm | Quản trị Stride</title>
      <PageHeading
        title="Sản phẩm"
        subtitle={
          products.data &&
          `${products.data.meta.total} sản phẩm${q && ` khớp "${q}"`}, kể cả đang ẩn`
        }
      >
        <ButtonLink to="/admin/san-pham/moi" className="gap-2">
          <Icon name="plus" className="size-4" />
          Thêm sản phẩm
        </ButtonLink>
      </PageHeading>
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
              { label: 'Thao tác', srOnly: true },
            ]}
          >
            {products.data.data.map((product) => (
              <tr key={product.id}>
                <td>
                  <Link
                    to={`/admin/san-pham/${product.id}`}
                    className="font-medium hover:text-neutral-500"
                  >
                    {product.name}
                  </Link>
                  <span className="block text-xs text-neutral-500">{product.slug}</span>
                </td>
                <td className="hidden sm:table-cell">{product.category.name}</td>
                <td className="hidden sm:table-cell">{GENDER_LABELS[product.gender]}</td>
                <td>{product.colorwayCount}</td>
                <td>
                  {product.isActive ? (
                    <Tag tone="positive">Đang bán</Tag>
                  ) : (
                    <Tag tone="plain">Đang ẩn</Tag>
                  )}
                </td>
                <td className="text-right">
                  <Link
                    to={`/admin/san-pham/${product.id}`}
                    aria-label={`Sửa ${product.name}`}
                    className="font-medium hover:text-neutral-500"
                  >
                    Sửa
                  </Link>
                </td>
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
      className="flex items-center gap-2"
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
        className={`${FIELD_CLASS}`}
      />
      <Button type="submit" variant="secondary">
        Tìm
      </Button>
    </form>
  )
}
