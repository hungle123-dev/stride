import { useRef, useState, type FocusEvent, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import type { CategoryNode } from '../features/catalog/categories-api.ts'
import type { Sport } from '../features/catalog/sports-api.ts'
import { GENDER_MENU, productListPath } from '../features/catalog/catalog-links.ts'

interface MenuData {
  categories: CategoryNode[]
  sports: Sport[]
}

type Gender = (typeof GENDER_MENU)[number]['gender']

function GenderPanel({
  gender,
  label,
  categories,
  sports,
  onNavigate,
}: MenuData & { gender: Gender; label: string; onNavigate: () => void }) {
  return (
    <div className="mx-auto grid max-w-7xl grid-cols-4 gap-8 px-4 py-8 text-sm">
      {categories.map((root) => (
        <div key={root.id}>
          <h3 className="mb-3 font-semibold">
            <Link to={productListPath({ gender, category: root.slug })} onClick={onNavigate}>
              {root.name}
            </Link>
          </h3>
          <ul className="space-y-2 text-neutral-600">
            {root.children.map((child) => (
              <li key={child.id}>
                <Link
                  to={productListPath({ gender, category: child.slug })}
                  onClick={onNavigate}
                  className="hover:text-neutral-900"
                >
                  {child.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div>
        <h3 className="mb-3 font-semibold">Môn thể thao</h3>
        <ul className="space-y-2 text-neutral-600">
          {sports.map((sport) => (
            <li key={sport.id}>
              <Link
                to={productListPath({ gender, sport: sport.slug })}
                onClick={onNavigate}
                className="hover:text-neutral-900"
              >
                {sport.name}
              </Link>
            </li>
          ))}
          <li>
            <Link to={productListPath({ gender })} onClick={onNavigate} className="font-medium">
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
  const [open, setOpen] = useState<Gender | null>(null)
  const buttons = useRef(new Map<Gender, HTMLButtonElement>())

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
      <ul className="flex gap-6 text-sm font-medium">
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
              className="py-5 hover:underline aria-expanded:underline aria-expanded:underline-offset-8"
            >
              {label}
            </button>
            <div
              id={`mega-${gender}`}
              hidden={open !== gender}
              className="absolute inset-x-0 top-full z-20 border-b border-neutral-200 bg-white shadow-lg"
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
          <Link to={productListPath({ onSale: 'true' })} className="block py-5 hover:underline">
            Sale
          </Link>
        </li>
      </ul>
    </nav>
  )
}
