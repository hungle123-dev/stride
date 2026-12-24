import type { ReactNode } from 'react'
import { Icon } from '../../shared/ui/icon.tsx'

/** Khung mở/gập dùng chung cho mọi nhóm bộ lọc, kể cả giá và ưu đãi. */
export function FilterSection({
  title,
  chosen = 0,
  children,
}: {
  title: string
  chosen?: number
  children: ReactNode
}) {
  return (
    <details open className="group border-b border-neutral-200 py-6 first:pt-0">
      <summary className="flex cursor-pointer list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">
        <span>
          {title}
          {chosen > 0 && <span className="font-normal"> ({chosen})</span>}
        </span>
        <Icon
          name="chevron-down"
          className="size-5 group-open:rotate-180 motion-safe:transition-transform"
        />
      </summary>
      <div className="pt-4">{children}</div>
    </details>
  )
}
