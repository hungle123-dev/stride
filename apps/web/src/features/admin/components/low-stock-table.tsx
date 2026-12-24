import { Link } from 'react-router'
import { DataTable } from '@/components/display/data-table.tsx'
import type { LowStockRow } from '@/features/admin/api/admin-inventory-api.ts'
import { StockEditor } from './stock-editor.tsx'

/** Size sắp hết (WEB-15), sửa tồn ngay trên dòng. */
export function LowStockTable({ skus }: { skus: LowStockRow[] }) {
  return (
    <DataTable
      columns={[
        { label: 'Sản phẩm' },
        { label: 'Phối màu' },
        { label: 'Size' },
        { label: 'Tồn hiện tại' },
        { label: 'Cập nhật tồn' },
      ]}
    >
      {skus.map((sku) => (
        <tr key={sku.id}>
          <td>
            <Link
              to={`/admin/san-pham/${sku.colorway.product.id}`}
              className="font-medium hover:text-neutral-500"
            >
              {sku.colorway.product.name}
            </Link>
          </td>
          <td>
            {sku.colorway.styleCode} · {sku.colorway.name}
          </td>
          <td>{sku.size}</td>
          <td className="font-medium whitespace-nowrap">
            <span
              aria-hidden="true"
              className={`mr-2 inline-block size-1.5 rounded-full align-middle ${sku.stock === 0 ? 'bg-danger' : 'bg-accent'}`}
            />
            {sku.stock === 0 ? <span className="text-danger">Hết hàng</span> : sku.stock}
          </td>
          <td>
            <StockEditor
              sku={sku}
              label={`Tồn ${sku.colorway.styleCode} size ${sku.size}`}
              hideLabel
            />
          </td>
        </tr>
      ))}
    </DataTable>
  )
}
