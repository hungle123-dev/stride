import { useState } from 'react'
import { Link } from 'react-router'
import { TextButton } from '@/components/actions/text-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'
import {
  EXTRA_MENU,
  GENDER_MENU,
  productListPath,
  type CategoryNode,
  type MenuGender,
} from '@/features/catalog/index.ts'
import { MobileAccountLinks } from './mobile-account-links.tsx'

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
  if (!open) return null
  return (
    <Sheet id="mobile-menu" title="Menu" onClose={onClose}>
      <MenuLinks categories={categories} onNavigate={onNavigate} />
      <MobileAccountLinks onNavigate={onNavigate} />
    </Sheet>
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
          Bộ sưu tập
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
      {EXTRA_MENU.map(([label, filter]) => (
        <li key={label}>
          <Link to={productListPath(filter)} onClick={onNavigate} className={TOP_LINK}>
            {label}
          </Link>
        </li>
      ))}
      <li>
        <Link to="/mo-ban" onClick={onNavigate} className={TOP_LINK}>
          Mở bán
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
      <TextButton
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
      </TextButton>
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
