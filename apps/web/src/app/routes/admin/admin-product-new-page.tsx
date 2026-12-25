import { useNavigate } from 'react-router'
import { BackLink } from '@/components/navigation/back-link.tsx'
import { ProductForm, useProductMutations } from '@/features/admin/index.ts'

/** `/admin/san-pham/moi` (WEB-14): tạo xong thì sang trang sửa để thêm phối màu. */
export function AdminProductNewPage() {
  const { create } = useProductMutations()
  const navigate = useNavigate()
  return (
    <section className="space-y-6">
      <title>Thêm sản phẩm | Quản trị Stride</title>
      <ProductForm
        heading={
          <div>
            <BackLink to="/admin/san-pham" label="Sản phẩm" />
            <h1 className="text-2xl sm:text-3xl font-semibold">Thêm sản phẩm</h1>
          </div>
        }
        submitLabel="Tạo sản phẩm"
        onSave={async (input) => {
          const product = await create.mutateAsync(input)
          await navigate(`/admin/san-pham/${product.id}`)
        }}
      />
    </section>
  )
}
