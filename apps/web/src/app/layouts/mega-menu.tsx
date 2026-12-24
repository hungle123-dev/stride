import {
  lazy,
  Suspense,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
} from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import {
  GENDER_MENU,
  productListPath,
  type CategoryNode,
  type MenuGender,
  type Sport,
} from '@/features/catalog/index.ts'

// Bảng chỉ hiện khi rê chuột hay bấm; tải ngay sau lần vẽ đầu nên lúc cần đã có
const GenderPanel = lazy(async () => ({
  default: (await import('./gender-panel.tsx')).GenderPanel,
}))

// Gạch chân 2 px khi mở, rê chuột hay đang xem mục đó: không đổi cỡ chữ nên thanh không nhảy
const TAB =
  'flex h-15 items-center border-b-2 border-transparent px-3 text-neutral-500 hover:border-ink hover:text-ink aria-expanded:border-ink aria-expanded:text-ink data-active:border-ink data-active:text-ink'

/**
 * Menu chính trên màn hình rộng (WEB-01). Theo mẫu "disclosure navigation" của WAI-ARIA:
 * mỗi mục là một nút mở bảng liên kết; Esc đóng và trả focus về nút; focus rời menu thì đóng.
 * Có chuột thì rê vào là mở, rời ra là đóng.
 */
export function MegaMenu({ categories, sports }: { categories: CategoryNode[]; sports: Sport[] }) {
  const { open, setOpen, close, navProps, buttonProps } = useMenu()
  const browsing = useBrowsingParams()

  /** Mục không có bảng: "Mới & Nổi bật", "Sale". */
  const plainTab = (label: string, filter: Record<string, string>) => (
    <li onMouseEnter={close}>
      <Link
        to={productListPath(filter)}
        data-active={browsing.toString() === new URLSearchParams(filter).toString() || undefined}
        className={TAB}
      >
        {label}
      </Link>
    </li>
  )

  return (
    <nav aria-label="Danh mục chính" {...navProps}>
      <ul className="flex font-medium">
        {plainTab('Mới & Nổi bật', { sort: 'newest' })}
        {GENDER_MENU.map(({ gender, label }) => (
          <li key={gender} onMouseEnter={() => setOpen(gender)}>
            <button
              type="button"
              aria-controls={`mega-${gender}`}
              data-active={browsing.get('gender') === gender || undefined}
              className={TAB}
              {...buttonProps(gender)}
            >
              {label}
            </button>
            <div
              id={`mega-${gender}`}
              hidden={open !== gender}
              className="absolute inset-x-0 top-full z-20 -mt-px bg-white"
            >
              <Suspense fallback={null}>
                <GenderPanel
                  gender={gender}
                  label={label}
                  categories={categories}
                  sports={sports}
                  onNavigate={close}
                />
              </Suspense>
            </div>
          </li>
        ))}
        {plainTab('Sale', { onSale: 'true' })}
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

/** Bộ lọc của trang danh sách đang xem; ở trang khác thì rỗng, không mục nào được gạch chân. */
function useBrowsingParams(): URLSearchParams {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  return pathname === productListPath() ? params : new URLSearchParams()
}

/** Bảng nào đang mở, và mọi cách mở, đóng nó bằng chuột hay bàn phím. */
function useMenu() {
  const [open, setOpen] = useState<MenuGender | null>(null)
  const buttons = useRef(new Map<MenuGender, HTMLButtonElement>())
  const close = () => setOpen(null)

  const navProps = {
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || open === null) return
      buttons.current.get(open)?.focus()
      close()
    },
    onBlur: (event: FocusEvent<HTMLElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) close()
    },
    onMouseLeave: close,
  }
  const buttonProps = (gender: MenuGender) => ({
    ref: (node: HTMLButtonElement | null) => {
      if (node) buttons.current.set(gender, node)
    },
    'aria-expanded': open === gender,
    onClick: (event: MouseEvent) => {
      // detail = 0 là bấm bằng bàn phím. Chuột đã mở bảng lúc rê vào, bấm thêm không được đóng mất
      const byKeyboard = event.detail === 0
      setOpen(byKeyboard && open === gender ? null : gender)
    },
  })
  return { open, setOpen, close, navProps, buttonProps }
}
