import { Link } from 'react-router'
import { Icon } from '@/components/display/icon.tsx'

/** Liên kết về trang danh sách, đặt trên tiêu đề của trang chi tiết. */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link
      to={to}
      className="inline-flex items-center gap-2 text-sm max-md:min-h-11 font-medium text-neutral-500 hover:text-ink"
    >
      <Icon name="chevron-left" className="size-4" />
      {label}
    </Link>
  )
}
