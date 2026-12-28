import { useState } from 'react'
import { Select } from '@/components/forms/select.tsx'
import { TextField } from '@/components/forms/text-field.tsx'
import { useAdminProduct, useAdminProducts } from '@/features/admin/api/use-admin-products.ts'

function productPrompt({ data, isError }: ReturnType<typeof useAdminProducts>): string {
  if (isError) return 'Không tải được sản phẩm'
  if (data === undefined) return 'Đang tìm…'
  return data.data.length === 0 ? 'Không có sản phẩm nào khớp' : 'Chọn sản phẩm'
}

/** Tìm sản phẩm rồi chọn phối màu; form chỉ gửi `colorwayId`. */
export function DropColorwayField({ error }: { error: string | undefined }) {
  const [q, setQ] = useState('')
  const [productId, setProductId] = useState('')
  const products = useAdminProducts(q.trim(), 1)
  const product = useAdminProduct(productId)
  return (
    <>
      <TextField
        label="Tìm sản phẩm"
        name="q"
        type="search"
        value={q}
        onChange={(event) => {
          setQ(event.target.value)
          // Sản phẩm đang chọn có thể không còn trong danh sách: bỏ cả phối màu của nó
          setProductId('')
        }}
        // Ô tìm nằm trong form của ngăn: Enter không được tạo đợt
        onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
      />
      <Select
        label="Sản phẩm"
        value={productId}
        onChange={(event) => setProductId(event.target.value)}
      >
        <option value="">{productPrompt(products)}</option>
        {products.data?.data.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </Select>
      {/* key: đổi sản phẩm thì bỏ phối màu đang chọn */}
      <Select key={productId} label="Phối màu" name="colorwayId" error={error}>
        <option value="">Chọn phối màu</option>
        {product.data?.colorways.map(({ id, name, styleCode }) => (
          <option key={id} value={id}>
            {name} ({styleCode})
          </option>
        ))}
      </Select>
    </>
  )
}
