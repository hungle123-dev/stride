import { Link, useParams } from 'react-router'
import { NotFoundPage } from '@/app/routes/not-found-page.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { Tag } from '@/components/ui/tag.tsx'
import {
  ColorwaySection,
  ProductForm,
  useAdminProduct,
  useProductMutations,
} from '@/features/admin/index.ts'
import { isNotFound } from '@/lib/api-client.ts'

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
      <Link to="/admin/san-pham" className="text-sm font-medium hover:text-neutral-500">
        ← Sản phẩm
      </Link>
      <h1 className="text-3xl font-medium">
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
