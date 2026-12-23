import { Link, useParams } from 'react-router'
import { isNotFound } from '../../shared/api-client.ts'
import { NotFoundPage } from '../../shared/not-found-page.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { Tag } from '../../shared/ui/tag.tsx'
import { ColorwaySection } from './colorway-section.tsx'
import { ProductForm } from './product-form.tsx'
import { useAdminProduct, useProductMutations } from './use-admin-products.ts'

/** `/admin/san-pham/:id`: sửa, ẩn hoặc hiện (WEB-14); phối màu, ảnh, size (WEB-15). */
export function AdminProductPage() {
  const { id = '' } = useParams()
  const product = useAdminProduct(id)
  const { update } = useProductMutations()

  if (product.isPending) return <LoadingMessage what="sản phẩm" />
  if (product.isError) {
    if (isNotFound(product.error)) return <NotFoundPage />
    return <ErrorMessage what="sản phẩm" error={product.error} />
  }
  return (
    <section className="max-w-3xl space-y-6">
      <title>{`${product.data.name} | Quản trị Stride`}</title>
      <Link to="/admin/san-pham" className="text-sm underline">
        ← Sản phẩm
      </Link>
      <h1 className="text-2xl font-bold">
        {product.data.name}
        {!product.data.isActive && (
          <>
            {' '}
            <Tag>Đang ẩn</Tag>
          </>
        )}
      </h1>
      <ProductForm
        initial={product.data}
        submitLabel="Lưu thay đổi"
        onSave={(patch) => update.mutateAsync({ id, patch })}
      />
      <ColorwaySection product={product.data} />
    </section>
  )
}
