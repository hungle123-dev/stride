import { Link, useParams } from 'react-router'
import { ProductForm } from './product-form.tsx'
import { useAdminProduct, useSaveProduct } from './use-admin-products.ts'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'

/** `/admin/san-pham/:id` (WEB-14): sửa, ẩn hoặc hiện. Phối màu, ảnh, size thêm ở WEB-15. */
export function AdminProductPage() {
  const { id = '' } = useParams()
  const product = useAdminProduct(id)
  const { update } = useSaveProduct()

  if (product.isPending) return <p>Đang tải…</p>
  if (product.isError) return <ErrorMessage what="sản phẩm" error={product.error} />
  return (
    <section className="max-w-3xl space-y-6">
      <title>{`${product.data.name} | Quản trị Stride`}</title>
      <Link to="/admin/san-pham" className="text-sm underline">
        ← Sản phẩm
      </Link>
      <h1 className="text-2xl font-bold">
        {product.data.name}
        {!product.data.isActive && (
          <span className="ml-3 rounded bg-neutral-200 px-2 py-0.5 align-middle text-xs font-medium">
            Đang ẩn
          </span>
        )}
      </h1>
      <ProductForm
        initial={product.data}
        submitLabel="Lưu thay đổi"
        onSave={(patch) => update.mutateAsync({ id, patch })}
      />
    </section>
  )
}
