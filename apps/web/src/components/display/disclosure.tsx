import { useState, type ReactNode } from 'react'
import { Icon } from '@/components/display/icon.tsx'

interface DisclosureProps {
  title: ReactNode
  /** Để nơi khác mở và cuộn tới mục này (nút "Hướng dẫn chọn size"). */
  id?: string
  count?: number
  /** Mở sẵn lúc đầu; khách vẫn tự gập được. */
  open?: boolean
  children: ReactNode
}

/**
 * Mục mở/gập bằng `<details>` của trình duyệt: không cần JS, bàn phím và trình đọc màn hình dùng
 * sẵn. `count` ghi số lựa chọn đang bật cạnh tiêu đề (bộ lọc). Kẻ dưới mỗi mục.
 */
export function Disclosure({ id, title, count = 0, open = true, children }: DisclosureProps) {
  // Chỉ lấy giá trị lúc đầu: `open` đổi sau đó (bỏ ô tích cuối trong nhóm) không được gập mục lại
  const [initiallyOpen] = useState(open)
  return (
    <details
      id={id}
      open={initiallyOpen}
      className="group border-b border-neutral-200 py-6 first:pt-0"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between font-medium [&::-webkit-details-marker]:hidden">
        <span>
          {title}
          {count > 0 && <span className="font-normal"> ({count})</span>}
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
