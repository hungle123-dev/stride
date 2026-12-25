import { useState } from 'react'
import { Link } from 'react-router'
import { ToggleButton } from '@/components/actions/toggle-button.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { Tag } from '@/components/display/tag.tsx'
import type { AdminProductSummary } from '@/features/admin/api/admin-products-api.ts'
import { GENDER_LABELS } from '@/utils/labels.ts'

/** Danh sách sản phẩm (WEB-14), kể cả sản phẩm đang ẩn. */
export function ProductsTable({
  products,
  query = '',
}: {
  products: AdminProductSummary[]
  query?: string
}) {
  return (
    <DataTable
      mobileRows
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
        <ProductRow key={product.id + query} product={product} query={query} />
      ))}
    </DataTable>
  )
}

function ProductRow({ product, query }: { product: AdminProductSummary; query: string }) {
  const previews = product.previews ?? []
  const [style, setStyle] = useState(query.trim().toUpperCase())
  const selected = previews.find((c) => c.styleCode === style) ?? previews[0]
  const editUrl =
    '/admin/san-pham/' +
    product.id +
    (selected ? '?mau=' + encodeURIComponent(selected.styleCode) : '')
  return (
    <tr>
      <td data-layout="primary" data-title="Tên">
        <Link to={editUrl} className="flex items-center gap-3 font-medium hover:text-neutral-500">
          {selected?.url && (
            <img
              src={selected.url}
              loading="lazy"
              alt=""
              className="size-12 shrink-0 rounded bg-neutral-100 object-contain"
            />
          )}
          <span>{product.name}</span>
        </Link>
      </td>
      <td className="hidden sm:table-cell">{product.category.name}</td>
      <td className="hidden sm:table-cell">{GENDER_LABELS[product.gender]}</td>
      <td data-layout="full" data-title="Phối màu">
        <PreviewPicker product={product} selected={selected} setStyle={setStyle} />
      </td>
      <td data-title="Trạng thái">
        {product.isActive && !product.colorwayCount ? (
          <Tag tone="plain">Chưa có phối màu</Tag>
        ) : product.isActive ? (
          <Tag tone="positive">Đang hiện</Tag>
        ) : (
          <Tag tone="plain">Đang ẩn</Tag>
        )}
      </td>
      <td data-layout="actions" className="text-right">
        <Link
          to={editUrl}
          aria-label={`Sửa ${product.name}`}
          className="inline-flex items-center gap-1.5 font-medium hover:text-neutral-500"
        >
          <Icon name="edit" className="size-4" /> Sửa
        </Link>
      </td>
    </tr>
  )
}

function PreviewPicker({
  product,
  selected,
  setStyle,
}: {
  product: AdminProductSummary
  selected: NonNullable<AdminProductSummary['previews']>[number] | undefined
  setStyle: (style: string) => void
}) {
  const previews = product.previews ?? []
  return selected ? (
    <>
      <div className="flex flex-wrap gap-1">
        {previews.map((color) => (
          <ToggleButton
            look="preview"
            key={color.styleCode}
            onClick={() => setStyle(color.styleCode)}
            aria-label={'Xem ' + product.name + ' màu ' + color.name + ' ' + color.styleCode}
            pressed={selected === color}
          >
            {color.url ? (
              <img loading="lazy" src={color.url} alt="" className="size-10 object-contain" />
            ) : (
              <Icon name="box" className="size-4" />
            )}
          </ToggleButton>
        ))}
      </div>
      <span className="block mt-1 text-xs text-neutral-600">
        {selected.name} · {selected.styleCode}
      </span>
    </>
  ) : (
    product.colorwayCount
  )
}
