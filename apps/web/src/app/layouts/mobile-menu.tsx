import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/ui/icon.tsx'
import {
  GENDER_MENU,
  productListPath,
  type CategoryNode,
  type MenuGender,
} from '@/features/catalog/index.ts'

const ICON_BUTTON = 'grid size-11 place-items-center rounded-full hover:bg-neutral-200'

function GenderSection({
  gender,
  label,
  categories,
  onNavigate,
}: {
  gender: MenuGender
  label: string
  categories: CategoryNode[]
  onNavigate: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  return (
    <li>
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={`mobile-${gender}`}
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center justify-between py-3 text-2xl font-medium"
      >
        {label}
        <Icon
          name="chevron-down"
          className={`size-6 motion-safe:transition-transform ${expanded ? 'rotate-180' : ''}`}
        />
      </button>
      <ul
        id={`mobile-${gender}`}
        hidden={!expanded}
        className="space-y-3 pb-4 font-medium text-neutral-500"
      >
        <li>
          <Link to={productListPath({ gender })} onClick={onNavigate} className="text-ink">
            Tất cả hàng {label}
          </Link>
        </li>
        {categories
          .flatMap((root) => [root, ...root.children])
          .map((node) => (
            <li key={node.id}>
              <Link to={productListPath({ gender, category: node.slug })} onClick={onNavigate}>
                {node.name}
              </Link>
            </li>
          ))}
      </ul>
    </li>
  )
}

/** Menu trượt trên màn hình hẹp (WEB-01). Esc hoặc nút Đóng trả focus về nút mở. */
export function MobileMenu({ categories }: { categories: CategoryNode[] }) {
  const [open, setOpen] = useState(false)
  const openButton = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) closeButton.current?.focus()
  }, [open])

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
        onClick={() => setOpen(true)}
        className={ICON_BUTTON}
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
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        aria-hidden={!open}
        inert={!open}
        onKeyDown={(event) => event.key === 'Escape' && close()}
        className={`fixed inset-y-0 right-0 z-40 w-full max-w-sm overflow-y-auto bg-white px-6 py-4 motion-safe:transition-transform motion-safe:duration-300 ${
          open ? 'translate-x-0' : 'invisible translate-x-full'
        }`}
      >
        <div className="mb-4 flex justify-end">
          <button type="button" ref={closeButton} onClick={close} className={ICON_BUTTON}>
            <Icon name="close" />
            <span className="sr-only">Đóng</span>
          </button>
        </div>
        <ul>
          {GENDER_MENU.map(({ gender, label }) => (
            <GenderSection
              key={gender}
              gender={gender}
              label={label}
              categories={categories}
              onNavigate={() => setOpen(false)}
            />
          ))}
          <li className="py-3 text-2xl font-medium">
            <Link to={productListPath({ onSale: 'true' })} onClick={() => setOpen(false)}>
              Sale
            </Link>
          </li>
        </ul>
      </div>
    </>
  )
}
