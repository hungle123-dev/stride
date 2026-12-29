import { Link } from 'react-router'
import { DataTable } from '@/components/display/data-table.tsx'
import { Tag } from '@/components/display/tag.tsx'
import type { SkuRow } from '@/features/admin/api/admin-inventory-api.ts'
import { useCan } from '@/features/auth/index.ts'
import { sizeLabel } from '@/utils/size-label.ts'
import { StockEditor } from './stock-editor.tsx'

/** Tồn từng size (WEB-15), sửa ngay trên dòng. */
export function StockTable({ skus }: { skus: SkuRow[] }) {
  const canEdit = useCan('stock:edit')
  const canOpenProduct = useCan('catalog:manage')
  return (
    <DataTable
      mobileRows
      columns={[
        { label: 'Sản phẩm' },
        { label: 'Màu' },
        { label: 'Size' },
        { label: 'Bán được' },
        { label: 'Chờ giao' },
        { label: 'Trên kệ' },
        ...(canEdit ? [{ label: 'Bán được mới' }] : []),
      ]}
    >
      {skus.map((sku) => (
        <tr key={sku.id}>
          <td data-layout="full" data-title="Sản phẩm">
            <div className="flex items-center gap-3">
              {sku.colorway.image && (
                <img src={sku.colorway.image.url} alt="" className="size-11 rounded object-cover" />
              )}
              {canOpenProduct ? (
                <Link
                  to={`/admin/san-pham/${sku.colorway.product.id}?mau=${encodeURIComponent(sku.colorway.styleCode)}`}
                  className="font-medium hover:text-neutral-500"
                >
                  {sku.colorway.product.name}
                </Link>
              ) : (
                <span className="font-medium">{sku.colorway.product.name}</span>
              )}
              {!sku.isActive && <Tag tone="plain">Đang ẩn</Tag>}
            </div>
          </td>
          <td data-title="Màu">
            {sku.colorway.styleCode} · {sku.colorway.name}
          </td>
          <td data-title="Size">{sizeLabel(sku.size)}</td>
          <td data-title="Bán được" className="font-medium">
            {sku.stock === 0 ? <Tag tone="danger">Hết hàng</Tag> : sku.stock}
          </td>
          <td data-title="Chờ giao">{sku.awaiting}</td>
          <td data-title="Trên kệ">{sku.stock + sku.awaiting}</td>
          {canEdit && (
            <td data-layout="full" data-title="Bán được mới">
              <StockEditor
                sku={sku}
                label={`Tồn ${sku.colorway.styleCode} ${sizeLabel(sku.size, 'size ')}`}
                hideLabel
              />
            </td>
          )}
        </tr>
      ))}
    </DataTable>
  )
}
