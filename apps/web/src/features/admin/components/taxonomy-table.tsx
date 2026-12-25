import { TextButton } from '@/components/actions/text-button.tsx'
import { DataTable } from '@/components/display/data-table.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { Tag } from '@/components/display/tag.tsx'
import type { TaxonomyEntry } from '@/features/admin/api/admin-taxonomy-api.ts'

/** Danh mục cấp một thường không chứa sản phẩm trực tiếp: hiện tổng cả mục con. */
function totalProducts(entries: TaxonomyEntry[], { id, productCount }: TaxonomyEntry) {
  return entries
    .filter((entry) => entry.parentId === id)
    .reduce((sum, child) => sum + child.productCount, productCount)
}

/** Danh mục (mục con thụt vào dưới cha) hoặc môn thể thao (FR-ADM-15). */
export function TaxonomyTable({
  entries,
  onEdit,
}: {
  entries: TaxonomyEntry[]
  onEdit: (entry: TaxonomyEntry) => void
}) {
  return (
    <DataTable
      mobileRows
      columns={[
        { label: 'Tên' },
        { label: 'Sản phẩm' },
        { label: 'Thứ tự', wideOnly: true },
        { label: 'Trạng thái' },
        { label: 'Thao tác', srOnly: true },
      ]}
    >
      {entries.map((entry) => (
        <tr key={entry.id}>
          <td data-layout="primary" data-title="Tên">
            <span className={entry.parentId ? 'block pl-6' : 'font-semibold'}>{entry.name}</span>
          </td>
          <td data-title="Sản phẩm">{totalProducts(entries, entry)}</td>
          <td className="hidden sm:table-cell">{entry.position}</td>
          <td data-title="Trạng thái">
            {entry.isActive ? (
              <Tag tone="positive">Đang hiện</Tag>
            ) : (
              <Tag tone="plain">Đang ẩn</Tag>
            )}
          </td>
          <td data-layout="actions" className="text-right">
            <TextButton
              className="inline-flex items-center gap-1.5"
              aria-label={`Sửa ${entry.name}`}
              onClick={() => onEdit(entry)}
            >
              <Icon name="edit" className="size-4" /> Sửa
            </TextButton>
          </td>
        </tr>
      ))}
    </DataTable>
  )
}
