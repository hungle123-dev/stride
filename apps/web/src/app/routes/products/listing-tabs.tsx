import { Link } from 'react-router'
import { productListPath } from '@/features/catalog/index.ts'

// Lối tắt như mock: mỗi tab là một bộ lọc sẵn, thay cho bộ lọc đang chọn
const TABS: [string, Record<string, string>][] = [
  ['Tất cả', {}],
  ['Nam', { gender: 'MEN' }],
  ['Nữ', { gender: 'WOMEN' }],
  ['Trẻ em', { gender: 'KIDS' }],
  ['Chạy bộ', { sport: 'chay-bo' }],
  ['Quần áo', { category: 'quan-ao' }],
  ['Phụ kiện', { category: 'phu-kien' }],
  ['Giày', { category: 'giay' }],
  ['Bóng đá', { sport: 'bong-da' }],
]

export function ListingTabs({ params }: { params: URLSearchParams }) {
  const filters = new URLSearchParams(params)
  filters.delete('sort')
  filters.delete('page')
  return (
    <nav aria-label="Lối tắt danh mục" className="mb-4 border-b border-neutral-200">
      <ul className="flex gap-6 overflow-x-auto text-sm font-medium">
        {TABS.map(([label, filter]) => (
          <li key={label} className="shrink-0">
            <Link
              to={productListPath(filter)}
              aria-current={
                filters.toString() === new URLSearchParams(filter).toString() ? 'page' : undefined
              }
              className="block focus-visible:-outline-offset-2 border-b-2 border-transparent py-3 text-neutral-500 hover:text-ink aria-[current=page]:border-ink aria-[current=page]:text-ink"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
