import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Icon } from '@/components/display/icon.tsx'

interface FilterPanelProps {
  id: string
  open: boolean
  onClose: () => void
  onClear: () => void
  total: number | undefined
  /** Màn rộng: khách đã ẩn cột bộ lọc. */
  hiddenOnWide: boolean
  sort: ReactNode
  children: ReactNode
}

/**
 * Chỗ đặt bộ lọc: cột trái ở màn rộng, tấm phủ kín màn hình ở màn hẹp. Bộ lọc áp dụng ngay khi chọn,
 * nên nút dưới cùng chỉ đóng tấm phủ và báo còn bao nhiêu sản phẩm.
 */
export function FilterPanel({
  id,
  open,
  onClose,
  onClear,
  total,
  hiddenOnWide,
  sort,
  children,
}: FilterPanelProps) {
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    closeButton.current?.focus()
    // Trang phía sau không cuộn theo khi vuốt trong tấm phủ
    document.body.classList.add('max-md:overflow-hidden')
    return () => document.body.classList.remove('max-md:overflow-hidden')
  }, [open])

  return (
    <div
      id={id}
      onKeyDown={(event) => event.key === 'Escape' && open && onClose()}
      className={`max-md:fixed max-md:inset-0 max-md:z-30 max-md:flex-col max-md:bg-white ${open ? 'max-md:flex' : 'max-md:hidden'} ${hiddenOnWide ? 'md:hidden' : ''}`}
    >
      {open && (
        <div className="flex items-center justify-between px-6 py-3 md:hidden">
          <p className="text-xl font-medium">Lọc & sắp xếp</p>
          <button
            type="button"
            ref={closeButton}
            onClick={onClose}
            className="grid size-11 place-items-center rounded-full bg-neutral-100 hover:bg-neutral-200"
          >
            <Icon name="close" className="size-5" />
            <span className="sr-only">Đóng bộ lọc</span>
          </button>
        </div>
      )}
      <div className="max-md:flex-1 max-md:overflow-y-auto max-md:px-6 max-md:py-4">
        {open && <div className="mb-6 border-b border-neutral-200 pb-6 md:hidden">{sort}</div>}
        {children}
      </div>
      {open && (
        <div className="flex gap-2 border-t border-neutral-200 px-6 py-4 md:hidden">
          <Button variant="secondary" onClick={onClear} className="h-14.5">
            Xoá
          </Button>
          <Button size="block" onClick={onClose}>
            {total === undefined ? 'Xem sản phẩm' : `Xem ${total} sản phẩm`}
          </Button>
        </div>
      )}
    </div>
  )
}
