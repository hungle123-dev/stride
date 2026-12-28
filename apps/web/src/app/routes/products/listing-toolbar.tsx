import { Button } from '@/components/actions/button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { SortSelect, type SortSelectProps } from './sort-select.tsx'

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
  sort: SortSelectProps
}

/** Thanh dính đầu trang danh sách: tên, số kết quả, nút bộ lọc và sắp xếp. */
export function ListingToolbar({
  title,
  total,
  filterCount,
  filtersOpen,
  onOpenFilters,
  filtersHidden,
  onToggleFilters,
  sort,
}: ListingToolbarProps) {
  return (
    <div className="sticky top-0 z-15 -mx-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-white px-6 pb-4 lg:-mx-12 lg:px-12">
      {/* Màn hẹp: chiếm trọn hàng ngay từ đầu. Nếu để tự xuống dòng thì lúc số kết quả hiện ra, nút lọc
          rớt xuống hàng hai và đẩy cả lưới (CLS 0,17) */}
      <div className="flex items-baseline gap-2 max-md:basis-full">
        <h1 id="list-title" className="text-3xl font-semibold tracking-tight lg:text-4xl">
          {title}
        </h1>
        {/* Luôn có dòng này để chỗ của nó không xuất hiện sau khi tải (CLS) */}
        <p className="text-sm whitespace-nowrap text-neutral-500" aria-live="polite">
          {total === undefined ? '\u00a0' : `${total} kết quả`}
        </p>
      </div>
      <Button
        variant="secondary"
        size="sm"
        aria-expanded={filtersOpen}
        aria-controls="filter-panel"
        onClick={onOpenFilters}
        className="gap-2 md:hidden"
      >
        Lọc & sắp xếp{filterCount > 0 && ` (${filterCount})`}
        <Icon name="filter" className="size-5" />
      </Button>
      <div className="hidden items-center gap-2 md:flex">
        <Button
          variant="secondary"
          aria-controls="filter-panel"
          aria-expanded={!filtersHidden}
          onClick={onToggleFilters}
          className="gap-2"
        >
          <Icon name="filter" className="size-5" />
          {filtersHidden ? 'Hiện bộ lọc' : 'Ẩn bộ lọc'}
        </Button>
        <SortSelect {...sort} />
      </div>
    </div>
  )
}
