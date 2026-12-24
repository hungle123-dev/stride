import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { Icon } from '@/components/ui/icon.tsx'
import {
  GENDER_MENU,
  productListPath,
  type CategoryNode,
  type MenuGender,
} from '@/features/catalog/index.ts'
import { MobileAccountLinks } from './mobile-account-links.tsx'

const ICON_BUTTON = 'grid size-11 place-items-center rounded-full hover:bg-neutral-200'
const TOP_LINK = 'block py-3 text-2xl font-medium'

interface MobileDrawerProps {
  categories: CategoryNode[]
  open: boolean
  /** Đóng bằng Esc hay nút Đóng: trả focus về nút mở. */
  onClose: () => void
  /** Đóng vì đã sang trang khác. */
  onNavigate: () => void
}

/** Ngăn kéo menu (WEB-01): danh mục theo giới tính và lối vào tài khoản. */
export function MobileDrawer({ categories, open, onClose, onNavigate }: MobileDrawerProps) {
  const closeButton = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (open) closeButton.current?.focus()
  }, [open])
  useEffect(() => {
    if (!open) return
    // Vuốt trong menu không được làm trang phía sau trôi theo
    document.body.style.overflow = 'hidden'
    return () => void document.body.style.removeProperty('overflow')
  }, [open])

  return (
    <div
      id="mobile-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Menu"
      aria-hidden={!open}
      inert={!open}
      onKeyDown={(event) => event.key === 'Escape' && onClose()}
      className={`fixed inset-y-0 right-0 z-40 w-full overflow-y-auto bg-white px-6 py-4 motion-safe:transition-transform motion-safe:duration-300 ${
        open ? 'translate-x-0' : 'invisible translate-x-full'
      }`}
    >
      <div className="mb-4 flex justify-end">
        <button
          type="button"
          ref={closeButton}
          onClick={onClose}
          className={`${ICON_BUTTON} bg-neutral-100`}
        >
          <Icon name="close" />
          <span className="sr-only">Đóng</span>
        </button>
      </div>
      <MenuLinks categories={categories} onNavigate={onNavigate} />
      <MobileAccountLinks onNavigate={onNavigate} />
    </div>
  )
}

function MenuLinks({
  categories,
  onNavigate,
}: {
  categories: CategoryNode[]
  onNavigate: () => void
}) {
  return (
    <ul>
      <li>
        <Link to={productListPath({ sort: 'newest' })} onClick={onNavigate} className={TOP_LINK}>
          Mới & Nổi bật
        </Link>
      </li>
      {GENDER_MENU.map(({ gender, label }) => (
        <GenderSection
          key={gender}
          gender={gender}
          label={label}
          categories={categories}
          onNavigate={onNavigate}
        />
      ))}
      <li>
        <Link to={productListPath({ onSale: 'true' })} onClick={onNavigate} className={TOP_LINK}>
          Sale
        </Link>
      </li>
    </ul>
  )
}

interface GenderSectionProps {
  gender: MenuGender
  label: string
  categories: CategoryNode[]
  onNavigate: () => void
}

function GenderSection({ gender, label, categories, onNavigate }: GenderSectionProps) {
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
            Tất cả hàng {label.toLowerCase()}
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
