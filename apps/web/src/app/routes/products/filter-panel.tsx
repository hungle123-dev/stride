import type { ReactNode } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'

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
  if (!open)
    return (
      <div id={id} className={hiddenOnWide ? 'hidden' : 'max-md:hidden'}>
        {children}
      </div>
    )
  return (
    <Sheet
      id={id}
      title="Lọc & sắp xếp"
      closeLabel="Đóng bộ lọc"
      onClose={onClose}
      footer={
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClear} className="h-13">
            Xoá
          </Button>
          <Button size="block" onClick={onClose}>
            {total === undefined ? 'Xem sản phẩm' : 'Xem ' + total + ' sản phẩm'}
          </Button>
        </div>
      }
    >
      <div className="my-6 border-b border-neutral-200 pb-6">{sort}</div>
      {children}
    </Sheet>
  )
}
