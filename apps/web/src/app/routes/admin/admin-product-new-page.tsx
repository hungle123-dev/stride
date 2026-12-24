import { Link, useNavigate } from 'react-router'
import { ProductForm, useProductMutations } from '@/features/admin/index.ts'

/** `/admin/san-pham/moi` (WEB-14): tạo xong thì sang trang sửa để thêm phối màu. */
export function AdminProductNewPage() {
  const { create } = useProductMutations()
  const navigate = useNavigate()
  return (
    <section className="max-w-3xl space-y-6">
      <title>Thêm sản phẩm | Quản trị Stride</title>
      <Link to="/admin/san-pham" className="text-sm font-medium hover:text-neutral-500">
        ← Sản phẩm
      </Link>
      <h1 className="text-3xl font-medium">Thêm sản phẩm</h1>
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
