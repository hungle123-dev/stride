import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { IconButton } from '@/components/actions/icon-button.tsx'
import { Icon } from '@/components/display/icon.tsx'

interface SheetProps {
  id?: string
  closeLabel?: string
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
}

/** Ngăn kéo từ cạnh phải bằng `<dialog>`: trình duyệt lo giữ focus, phím Esc và lớp phủ. */
export function Sheet({ id, closeLabel = 'Đóng', title, onClose, children, footer }: SheetProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  // Layout effect: đóng khi `dialog` còn trong trang thì trình duyệt mới trả focus về nút đã mở
  useLayoutEffect(() => {
    const node = dialog.current
    node?.showModal()
    node?.querySelector('button')?.focus({ preventScroll: true })
    return () => node?.close()
  }, [])
  return (
    <dialog
      id={id}
      ref={dialog}
      aria-label={title}
      onCancel={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !e.defaultPrevented) {
          e.preventDefault()
          onClose()
        }
      }}
      // Bấm vào lớp phủ: sự kiện tới chính `dialog`, không tới phần tử con
      onClick={(event) => event.target === event.currentTarget && onClose()}
      className="fixed inset-y-0 right-0 left-auto m-0 h-dvh max-h-none w-full max-w-[29rem] bg-white text-ink backdrop:bg-ink/45"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <h2 className="text-xl font-semibold">{title}</h2>
          <IconButton label={closeLabel} onClick={onClose}>
            <Icon name="close" />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain px-5">{children}</div>
        {footer && <div className="border-t border-neutral-200 p-5">{footer}</div>}
      </div>
    </dialog>
  )
}
