import { Icon } from '@/components/display/icon.tsx'

/** Lựa chọn đang bật, bấm để bỏ (bộ lọc trang danh sách). */
export function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      aria-label={`Bỏ lọc ${label}`}
      onClick={onRemove}
      className="inline-flex h-8.5 items-center gap-2 rounded-full bg-neutral-100 px-4 text-sm font-medium transition-colors hover:bg-neutral-200"
    >
      {label}
      <Icon name="close" className="size-4" />
    </button>
  )
}
