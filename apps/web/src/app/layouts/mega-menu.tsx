import { useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import {
  GENDER_MENU,
  productListPath,
  type CategoryNode,
  type MenuGender,
  type Sport,
} from '@/features/catalog/index.ts'

const LINKS = 'space-y-2.5 text-sm font-medium'
const LINK = 'hover:text-neutral-500'
// Gạch chân 2 px khi mở, rê chuột hay đang xem mục đó: không đổi cỡ chữ nên thanh không nhảy
const TAB =
  'flex h-15 items-center border-b-2 border-transparent px-3 text-neutral-500 hover:border-ink hover:text-ink aria-expanded:border-ink aria-expanded:text-ink data-active:border-ink data-active:text-ink'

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
    <div className="mx-auto grid max-w-6xl grid-cols-5 gap-12 px-12 pt-9 pb-15">
      <div>
        <h3 className="mb-4 font-medium">Nổi bật</h3>
        <ul className={LINKS}>
          <li>
            <Link
              to={productListPath({ gender, sort: 'newest' })}
              onClick={onNavigate}
              className={LINK}
            >
              Hàng mới về
            </Link>
          </li>
          <li>
            <Link
              to={productListPath({ gender, onSale: 'true' })}
              onClick={onNavigate}
              className={LINK}
            >
              Sale cho {label.toLowerCase()}
            </Link>
          </li>
          <li>
            <Link to={productListPath({ gender })} onClick={onNavigate} className={LINK}>
              Tất cả hàng {label.toLowerCase()}
            </Link>
          </li>
        </ul>
      </div>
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
        <h3 className="mb-4 font-medium">Theo môn</h3>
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
        </ul>
      </div>
    </div>
  )
}

/**
 * Menu chính trên màn hình rộng (WEB-01). Theo mẫu "disclosure navigation" của WAI-ARIA:
 * mỗi mục là một nút mở bảng liên kết; Esc đóng và trả focus về nút; focus rời menu thì đóng.
 * Có chuột thì rê vào là mở, rời ra là đóng.
 */
export function MegaMenu({ categories, sports }: MenuData) {
  const [open, setOpen] = useState<MenuGender | null>(null)
  const buttons = useRef(new Map<MenuGender, HTMLButtonElement>())
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const browsing = pathname === productListPath() ? params : new URLSearchParams()

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || open === null) return
    buttons.current.get(open)?.focus()
    setOpen(null)
  }
  const onBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(null)
  }

  const onClick = (event: MouseEvent, gender: MenuGender) => {
    // detail = 0 là bấm bằng bàn phím. Chuột đã mở bảng lúc rê vào, bấm thêm không được đóng mất
    const byKeyboard = event.detail === 0
    setOpen(byKeyboard && open === gender ? null : gender)
  }

  return (
    <nav
      aria-label="Danh mục chính"
      onKeyDown={onKeyDown}
      onBlur={onBlur}
      onMouseLeave={() => setOpen(null)}
    >
      <ul className="flex font-medium">
        <li onMouseEnter={() => setOpen(null)}>
          <Link
            to={productListPath({ sort: 'newest' })}
            data-active={browsing.toString() === 'sort=newest' || undefined}
            className={TAB}
          >
            Mới & Nổi bật
          </Link>
        </li>
        {GENDER_MENU.map(({ gender, label }) => (
          <li key={gender} onMouseEnter={() => setOpen(gender)}>
            <button
              type="button"
              ref={(node) => {
                if (node) buttons.current.set(gender, node)
              }}
              aria-expanded={open === gender}
              aria-controls={`mega-${gender}`}
              data-active={browsing.get('gender') === gender || undefined}
              onClick={(event) => onClick(event, gender)}
              className={TAB}
            >
              {label}
            </button>
            <div
              id={`mega-${gender}`}
              hidden={open !== gender}
              className="absolute inset-x-0 top-full z-20 -mt-px bg-white"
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
        <li onMouseEnter={() => setOpen(null)}>
          <Link
            to={productListPath({ onSale: 'true' })}
            data-active={browsing.toString() === 'onSale=true' || undefined}
            className={TAB}
          >
            Sale
          </Link>
        </li>
      </ul>
      {open !== null && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-full z-10 h-dvh bg-ink/36 backdrop-blur-xs"
        />
      )}
    </nav>
  )
}
