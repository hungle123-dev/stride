import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import type { CategoryNode } from '../features/catalog/categories-api.ts'
import { GENDER_MENU, productListPath } from '../features/catalog/catalog-links.ts'

type Gender = (typeof GENDER_MENU)[number]['gender']

function GenderSection({
  gender,
  label,
  categories,
  onNavigate,
}: {
  gender: Gender
  label: string
  categories: CategoryNode[]
  onNavigate: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  return (
    <li className="border-b border-neutral-200">
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={`mobile-${gender}`}
        onClick={() => setExpanded(!expanded)}
        className="flex w-full justify-between py-4 text-lg font-medium"
      >
        {label}
        <span aria-hidden="true">{expanded ? '−' : '+'}</span>
      </button>
      <ul id={`mobile-${gender}`} hidden={!expanded} className="space-y-3 pb-4 pl-4">
        <li>
          <Link to={productListPath({ gender })} onClick={onNavigate} className="font-medium">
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
        className="p-2 text-sm font-medium"
      >
        Menu
      </button>
      <div
        id="mobile-menu"
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
        aria-hidden={!open}
        inert={!open}
        onKeyDown={(event) => event.key === 'Escape' && close()}
        className={`fixed inset-y-0 right-0 z-30 w-full max-w-sm overflow-y-auto bg-white px-6 py-4 shadow-xl transition-transform duration-300 motion-reduce:transition-none ${
          open ? 'translate-x-0' : 'invisible translate-x-full'
        }`}
      >
        <div className="mb-4 flex justify-end">
          <button type="button" ref={closeButton} onClick={close} className="p-2 text-sm">
            Đóng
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
          <li className="py-4 text-lg font-medium">
            <Link to={productListPath({ onSale: 'true' })} onClick={() => setOpen(false)}>
              Sale
            </Link>
          </li>
        </ul>
      </div>
    </>
  )
}
