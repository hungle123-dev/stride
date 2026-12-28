import {
  lazy,
  Suspense,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { TextButton } from '@/components/actions/text-button.tsx'
import {
  EXTRA_MENU,
  GENDER_MENU,
  productListPath,
  type CategoryNode,
  type MenuGender,
  type Sport,
} from '@/features/catalog/index.ts'

// Bảng chỉ hiện khi khách mở menu nên tải riêng (WEB-13); con trỏ hay focus vào menu là tải trước
const loadPanel = () => import('./gender-panel.tsx')
const GenderPanel = lazy(async () => ({ default: (await loadPanel()).GenderPanel }))

/** Khung thả xuống của một mục; nội dung chỉ dựng khi mở. */
function Dropdown({ gender, open, children }: DropdownProps) {
  return (
    <div
      id={`mega-${gender}`}
      hidden={!open}
      className="absolute inset-x-0 top-full z-20 -mt-px bg-white"
    >
      {open && <Suspense fallback={null}>{children}</Suspense>}
    </div>
  )
}

interface DropdownProps {
  gender: MenuGender
  open: boolean
  children: ReactNode
}

// Gạch chân 2 px khi mở, rê chuột hay đang xem mục đó: không đổi cỡ chữ nên thanh không nhảy
const TAB =
  'flex h-17.5 items-center border-b-2 border-transparent px-3 text-sm font-medium hover:border-ink aria-expanded:border-ink data-active:border-ink'

/**
 * Menu chính trên màn hình rộng (WEB-01). Theo mẫu "disclosure navigation" của WAI-ARIA:
 * mỗi mục là một nút mở bảng liên kết; Esc đóng và trả focus về nút; focus rời menu thì đóng.
 * Có chuột thì rê vào là mở, rời ra là đóng.
 */
export function MegaMenu({ categories, sports }: { categories: CategoryNode[]; sports: Sport[] }) {
  const { open, setOpen, close, navProps, buttonProps } = useMenu()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const browsing = pathname === productListPath() ? params : new URLSearchParams()

  /** Mục không có bảng: "Mới & Nổi bật", "Sale". */
  const plainTab = (label: string, filter: Record<string, string>) => (
    <li key={label} onMouseEnter={close}>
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
    <nav
      aria-label="Danh mục chính"
      onMouseEnter={() => void loadPanel()}
      onFocus={() => void loadPanel()}
      {...navProps}
    >
      <ul className="flex font-medium">
        {plainTab('Bộ sưu tập', { sort: 'newest' })}
        {GENDER_MENU.map(({ gender, label }) => (
          <li key={gender} onMouseEnter={() => setOpen(gender)}>
            <TextButton
              aria-controls={`mega-${gender}`}
              data-active={browsing.get('gender') === gender || undefined}
              className={TAB}
              {...buttonProps(gender)}
            >
              {label}
            </TextButton>
            <Dropdown gender={gender} open={open === gender}>
              <GenderPanel
                gender={gender}
                label={label}
                categories={categories}
                sports={sports}
                onNavigate={close}
              />
            </Dropdown>
          </li>
        ))}
        {EXTRA_MENU.map(([label, filter]) => plainTab(label, filter))}
        <DropTab active={pathname === '/mo-ban'} onMouseEnter={close} />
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

function DropTab({ active, onMouseEnter }: { active: boolean; onMouseEnter: () => void }) {
  return (
    <li onMouseEnter={onMouseEnter}>
      <Link to="/mo-ban" data-active={active || undefined} className={TAB}>
        Mở bán
      </Link>
    </li>
  )
}

/** Bảng nào đang mở, và mọi cách mở, đóng nó bằng chuột hay bàn phím. */
function useMenu() {
  const [open, setOpen] = useState<MenuGender | null>(null)
  const buttons = useRef(new Map<MenuGender, HTMLButtonElement>())
  const close = () => setOpen(null)
  // Chạm vào mục đang mở thì đóng. Phải ghi lại lúc chạm xuống: `mouseenter` giả lập chạy trước `click`
  const closeOnTap = useRef(false)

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
    onPointerDown: (event: PointerEvent) => {
      closeOnTap.current = event.pointerType !== 'mouse' && open === gender
    },
    onClick: (event: MouseEvent) => {
      // detail = 0 là bấm bằng bàn phím. Chuột đã mở bảng lúc rê vào, bấm thêm không được đóng mất
      const byKeyboard = event.detail === 0
      setOpen(closeOnTap.current || (byKeyboard && open === gender) ? null : gender)
      closeOnTap.current = false
    },
  })
  return { open, setOpen, close, navProps, buttonProps }
}
