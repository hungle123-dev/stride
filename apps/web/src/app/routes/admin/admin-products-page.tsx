import { useSearchParams, type SetURLSearchParams } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Button } from '@/components/actions/button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { FIELD_CLASS } from '@/components/forms/field-class.ts'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { ProductsTable, useAdminProducts } from '@/features/admin/index.ts'
import { readText } from '@/utils/form-data.ts'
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
          <ProductsTable products={products.data.data} />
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
        className={FIELD_CLASS}
      />
      <Button type="submit" variant="secondary">
        Tìm
      </Button>
    </form>
  )
}
