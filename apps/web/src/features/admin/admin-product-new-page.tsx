import { Link, useNavigate } from 'react-router'
import { ProductForm } from './product-form.tsx'
import { useProductMutations } from './use-admin-products.ts'

/** `/admin/san-pham/moi` (WEB-14): tạo xong thì sang trang sửa để thêm phối màu. */
export function AdminProductNewPage() {
  const { create } = useProductMutations()
  const navigate = useNavigate()
  return (
    <section className="max-w-3xl space-y-6">
      <title>Thêm sản phẩm | Quản trị Stride</title>
      <Link to="/admin/san-pham" className="text-sm underline">
        ← Sản phẩm
      </Link>
      <h1 className="text-2xl font-bold">Thêm sản phẩm</h1>
      <ProductForm
        submitLabel="Tạo sản phẩm"
        onSave={async (input) => {
          const product = await create.mutateAsync(input)
          await navigate(`/admin/san-pham/${product.id}`)
        }}
      />
    </section>
  )
}
