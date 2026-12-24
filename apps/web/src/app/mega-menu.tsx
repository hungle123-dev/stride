import { useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import {
  GENDER_MENU,
  productListPath,
  type CategoryNode,
  type MenuGender,
  type Sport,
} from '../features/catalog/index.ts'

const LINKS = 'space-y-3 text-sm font-medium text-neutral-500'
const LINK = 'hover:text-ink'
// Gạch chân 2 px khi mở hay rê chuột, như tab: không đổi cỡ chữ nên thanh không nhảy
const TAB =
  'block border-b-2 border-transparent px-3 py-4 hover:border-ink aria-expanded:border-ink'

interface MenuData {
  categories: CategoryNode[]
  sports: Sport[]
}

function GenderPanel({
  gender,
  label,
  categories,
  sports,
  onNavigate,
}: MenuData & { gender: MenuGender; label: string; onNavigate: () => void }) {
  return (
    <div className="mx-auto grid max-w-5xl grid-cols-4 gap-12 px-12 pt-9 pb-15">
      {categories.map((root) => (
        <div key={root.id}>
          <h3 className="mb-4 font-medium">
            <Link to={productListPath({ gender, category: root.slug })} onClick={onNavigate}>
              {root.name}
            </Link>
          </h3>
          <ul className={LINKS}>
            {root.children.map((child) => (
              <li key={child.id}>
                <Link
                  to={productListPath({ gender, category: child.slug })}
                  onClick={onNavigate}
                  className={LINK}
                >
                  {child.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div>
        <h3 className="mb-4 font-medium">Môn thể thao</h3>
        <ul className={LINKS}>
          {sports.map((sport) => (
            <li key={sport.id}>
              <Link
                to={productListPath({ gender, sport: sport.slug })}
                onClick={onNavigate}
                className={LINK}
              >
                {sport.name}
              </Link>
            </li>
          ))}
          <li>
            <Link
              to={productListPath({ gender })}
              onClick={onNavigate}
              className="text-ink hover:text-neutral-500"
            >
              Tất cả hàng {label}
            </Link>
          </li>
        </ul>
      </div>
    </div>
  )
}

/**
 * Menu chính trên màn hình rộng (WEB-01). Theo mẫu "disclosure navigation" của WAI-ARIA:
 * mỗi mục là một nút mở bảng liên kết; Esc đóng và trả focus về nút; focus rời menu thì đóng.
 */
export function MegaMenu({ categories, sports }: MenuData) {
  const [open, setOpen] = useState<MenuGender | null>(null)
  const buttons = useRef(new Map<MenuGender, HTMLButtonElement>())

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || open === null) return
    buttons.current.get(open)?.focus()
    setOpen(null)
  }
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null)
  }

  return (
    <nav aria-label="Danh mục chính" onKeyDown={onKeyDown} onBlur={onBlur}>
      <ul className="flex font-medium">
        {GENDER_MENU.map(({ gender, label }) => (
          <li key={gender}>
            <button
              type="button"
              ref={(node) => {
                if (node) buttons.current.set(gender, node)
              }}
              aria-expanded={open === gender}
              aria-controls={`mega-${gender}`}
              onClick={() => setOpen(open === gender ? null : gender)}
              className={TAB}
            >
              {label}
            </button>
            <div
              id={`mega-${gender}`}
              hidden={open !== gender}
              className="absolute inset-x-0 top-full z-20 border-b border-neutral-200 bg-white"
            >
              <GenderPanel
                gender={gender}
                label={label}
                categories={categories}
                sports={sports}
                onNavigate={() => setOpen(null)}
              />
            </div>
          </li>
        ))}
        <li>
          <Link to={productListPath({ onSale: 'true' })} className={TAB}>
            Sale
          </Link>
        </li>
      </ul>
    </nav>
  )
}
