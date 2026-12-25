import { useSearchParams } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { PageHeading } from '@/components/display/page-heading.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { FilterBar } from '@/components/forms/filter-bar.tsx'
import { Pagination } from '@/components/navigation/pagination.tsx'
import { ProductsTable, useAdminProducts } from '@/features/admin/index.ts'
import { readPage } from '@/utils/url-params.ts'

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
      <FilterBar
        key={q}
        label="Tìm sản phẩm"
        search={{
          name: 'q',
          placeholder: 'Tên hoặc mã phối màu',
          label: 'Tên, mã phối màu hoặc đường dẫn',
          defaultValue: q,
        }}
        onApply={setParams}
      />
      {products.isPending ? (
        <LoadingMessage />
      ) : products.isError ? (
        <ErrorMessage what="sản phẩm" error={products.error} />
      ) : products.data.meta.total === 0 ? (
        <EmptyState
          icon="box"
          title={q ? `Không có sản phẩm nào khớp "${q}"` : 'Chưa có sản phẩm nào'}
        />
      ) : (
        <>
          <ProductsTable query={q} products={products.data.data} />
          <Pagination params={params} page={page} totalPages={products.data.meta.totalPages} />
        </>
      )}
    </section>
  )
}
