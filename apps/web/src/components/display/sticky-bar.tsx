import type { ReactNode } from 'react'

/**
 * Chỗ đặt nút chính (thêm vào giỏ, thanh toán): dính đáy ở màn hẹp, nằm trong cột ở màn rộng.
 * `data-buy-bar` để khung trang (`SiteLayout`) chừa chỗ bên dưới.
 */
export function StickyBar({
  className = '',
  children,
}: {
  className?: string
  children: ReactNode
}) {
  return (
    <div
      data-buy-bar=""
      className={`max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-15 max-lg:border-t max-lg:border-neutral-200 max-lg:bg-white max-lg:px-6 max-lg:py-3 ${className}`}
    >
      {children}
    </div>
  )
}
