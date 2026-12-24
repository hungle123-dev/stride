import { lazy, Suspense, useRef, useState } from 'react'
import { Icon } from '@/components/display/icon.tsx'
import type { CategoryNode } from '@/features/catalog/index.ts'

const MobileDrawer = lazy(async () => ({
  default: (await import('./mobile-drawer.tsx')).MobileDrawer,
}))

/**
 * Nút menu trên màn hình hẹp (WEB-01); Esc hoặc nút Đóng trả focus về nút này. Ngăn kéo tải riêng
 * ở lần mở đầu: khách màn rộng không bao giờ cần, nên không tính vào JS tải ngay (WEB-13).
 */
export function MobileMenu({ categories }: { categories: CategoryNode[] }) {
  const [open, setOpen] = useState(false)
  // Mở một lần thì giữ lại trong trang, để lần sau còn hiệu ứng trượt và mục đang mở
  const [opened, setOpened] = useState(false)
  const openButton = useRef<HTMLButtonElement>(null)

  const close = () => {
    setOpen(false)
    openButton.current?.focus()
  }

  return (
    <>
      <button
        type="button"
        ref={openButton}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => {
          setOpened(true)
          setOpen(true)
        }}
        className="grid size-11 place-items-center rounded-full hover:bg-neutral-200"
      >
        <Icon name="menu" />
        <span className="sr-only">Menu</span>
      </button>
      {/* Lớp mờ phía sau: bấm ra ngoài thì đóng, như mọi ngăn kéo trên điện thoại */}
      {open && (
        <div
          aria-hidden="true"
          onClick={close}
          className="fixed inset-0 z-30 bg-ink/36 backdrop-blur-xs"
        />
      )}
      {opened && (
        <Suspense fallback={null}>
          <MobileDrawer
            categories={categories}
            open={open}
            onClose={close}
            onNavigate={() => setOpen(false)}
          />
        </Suspense>
      )}
    </>
  )
}
