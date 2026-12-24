import { Icon } from '@/components/ui/icon.tsx'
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
    // z-15: trên nút tim của thẻ sản phẩm (z-10), dưới header (z-20)
    <div className="sticky top-(--sticky-top) z-15 motion-safe:transition-[top] motion-safe:duration-300 -mx-6 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-white px-6 pb-4 lg:-mx-12 lg:px-12">
      {/* Màn hẹp: chiếm trọn hàng ngay từ đầu. Nếu để tự xuống dòng thì lúc số kết quả hiện ra, nút lọc
          rớt xuống hàng hai và đẩy cả lưới (CLS 0,17) */}
      <div className="flex items-baseline gap-2 max-md:basis-full">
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
