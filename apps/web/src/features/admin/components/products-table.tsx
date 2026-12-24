import { Link } from 'react-router'
import { DataTable } from '@/components/display/data-table.tsx'
import { Tag } from '@/components/display/tag.tsx'
import type { AdminProductSummary } from '@/features/admin/api/admin-products-api.ts'
import { GENDER_LABELS } from '@/utils/labels.ts'

/** Danh sách sản phẩm (WEB-14), kể cả sản phẩm đang ẩn. */
export function ProductsTable({ products }: { products: AdminProductSummary[] }) {
  return (
    <DataTable
      columns={[
        { label: 'Tên' },
        { label: 'Danh mục', wideOnly: true },
        { label: 'Giới tính', wideOnly: true },
        { label: 'Phối màu' },
        { label: 'Trạng thái' },
        { label: 'Thao tác', srOnly: true },
      ]}
    >
      {products.map((product) => (
        <tr key={product.id}>
          <td>
            <Link
              to={`/admin/san-pham/${product.id}`}
              className="font-medium hover:text-neutral-500"
            >
              {product.name}
            </Link>
            <span className="block text-xs text-neutral-500">{product.slug}</span>
          </td>
          <td className="hidden sm:table-cell">{product.category.name}</td>
          <td className="hidden sm:table-cell">{GENDER_LABELS[product.gender]}</td>
          <td>{product.colorwayCount}</td>
          <td>
            {product.isActive ? (
              <Tag tone="positive">Đang bán</Tag>
            ) : (
              <Tag tone="plain">Đang ẩn</Tag>
            )}
          </td>
          <td className="text-right">
            <Link
              to={`/admin/san-pham/${product.id}`}
              aria-label={`Sửa ${product.name}`}
              className="font-medium hover:text-neutral-500"
            >
              Sửa
            </Link>
          </td>
        </tr>
      ))}
    </DataTable>
  )
}
