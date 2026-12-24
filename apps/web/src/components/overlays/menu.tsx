import type { ReactNode } from 'react'

/** Menu thả xuống bằng `<details>` của trình duyệt; chọn một mục là đóng. */
export function Menu({
  trigger,
  className = '',
  children,
}: {
  trigger: ReactNode
  className?: string
  children: ReactNode
}) {
  return (
    <details className={`relative ${className}`}>
      <summary className="cursor-pointer list-none hover:text-neutral-500">{trigger}</summary>
      <div
        className="absolute right-0 z-30 mt-2 w-52 rounded-[10px] bg-white py-2 text-ink shadow-float"
        // Bấm vào mục nào (chuột hay Enter đều sinh `click`) thì menu đóng
        onClick={(event) => event.currentTarget.parentElement?.removeAttribute('open')}
      >
        {children}
      </div>
    </details>
  )
}
