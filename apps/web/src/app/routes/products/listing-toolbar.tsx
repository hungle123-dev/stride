import type { ComponentProps } from 'react'
import { Icon } from '@/components/ui/icon.tsx'
import { SortSelect } from './sort-field.tsx'

interface ListingToolbarProps {
  title: string
  total: number | undefined
  filterCount: number
  /** Màn hẹp: tấm bộ lọc đang mở. */
  filtersOpen: boolean
  onOpenFilters: () => void
  /** Màn rộng: khách đã ẩn cột bộ lọc. */
  filtersHidden: boolean
  onToggleFilters: () => void
  sort: ComponentProps<typeof SortSelect>
}

/** Thanh dính đầu trang danh sách: tên, số kết quả, nút bộ lọc và sắp xếp. */
export function ListingToolbar(props: ListingToolbarProps) {
  const { title, total, filterCount, filtersOpen, onOpenFilters } = props
  const { filtersHidden, onToggleFilters, sort } = props
  return (
    <div className="sticky top-0 z-10 -mx-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-white px-6 pb-4 lg:-mx-12 lg:px-12">
      <div className="flex items-baseline gap-2">
        <h1 id="list-title" className="text-2xl font-medium">
          {title}
        </h1>
        {/* Luôn có dòng này để chỗ của nó không xuất hiện sau khi tải (CLS) */}
        <p className="text-neutral-500" aria-live="polite">
          {total === undefined ? '\u00a0' : `${total} kết quả`}
        </p>
      </div>
      <button
        type="button"
        aria-expanded={filtersOpen}
        aria-controls="filter-panel"
        onClick={onOpenFilters}
        className="inline-flex h-10 items-center gap-2 rounded-full border border-neutral-300 px-4 text-sm font-medium hover:border-ink md:hidden"
      >
        Lọc & sắp xếp{filterCount > 0 && ` (${filterCount})`}
        <Icon name="filter" className="size-5" />
      </button>
      <div className="hidden items-center gap-6 md:flex">
        <button
          type="button"
          aria-controls="filter-panel"
          onClick={onToggleFilters}
          className="inline-flex h-11 items-center gap-2 font-medium hover:text-neutral-500"
        >
          {filtersHidden ? 'Hiện bộ lọc' : 'Ẩn bộ lọc'}
          <Icon name="filter" className="size-5" />
        </button>
        <SortSelect {...sort} />
      </div>
    </div>
  )
}
