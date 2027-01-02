import { useRef, useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { IconButton } from '@/components/actions/icon-button.tsx'
import { TextButton } from '@/components/actions/text-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { Logo } from '@/components/display/logo.tsx'
import { SkipLink } from '@/components/navigation/skip-link.tsx'
import { UnsavedGuard } from '@/components/overlays/unsaved-guard.tsx'
import { useLowStockCount, useOrderCounts } from '@/features/admin/index.ts'
import {
  TWO_FACTOR_SETUP_PATH,
  useCan,
  useLogout,
  useSession,
  useTwoFactor,
} from '@/features/auth/index.ts'
import { ADMIN_SECTIONS, type AdminSection } from './admin-sections.ts'

const NAV_ITEM =
  'flex h-10 max-lg:h-11 items-center gap-3 rounded-md px-3 text-sm font-medium whitespace-nowrap text-neutral-300 hover:bg-neutral-800 hover:text-white'

/**
 * Khung `/admin` (WEB-13): chỉ nhân viên vào được. API vẫn tự chặn mọi route `/admin`; kiểm ở
 * đây để khách thấy lời giải thích thay vì một loạt lỗi 403. Mật độ `compact` (index.css) làm ô
 * nhập, nút thấp hơn trang khách.
 */
export function AdminLayout() {
  // RequireLogin ở router đã chờ xong phiên và chặn khách chưa đăng nhập
  const { user } = useSession()
  const { pathname } = useLocation()
  const twoFactor = useTwoFactor().data
  const allowed = ADMIN_SECTIONS.filter((section) => user?.permissions.includes(section.permission))
  const first = allowed[0]
  if (user === null || first === undefined) return <Forbidden />
  // FR-AUTH-17: không chờ câu trả lời mới vẽ trang; API vẫn chặn người chưa bật
  if (twoFactor?.required && !twoFactor.enabled)
    return <Navigate to={TWO_FACTOR_SETUP_PATH} replace />
  // Gõ địa chỉ của mục không được dùng (kể cả /admin với nhân viên kho) thì về mục đầu tiên
  const current = ADMIN_SECTIONS.toReversed().find(
    ({ to }) => pathname === to || pathname.startsWith(`${to}/`),
  )
  if (current && !allowed.includes(current)) return <Navigate to={first.to} replace />

  return (
    <div data-density="compact" className="min-h-dvh bg-neutral-50 lg:flex">
      <SkipLink />
      <AdminSidebar name={user.fullName} sections={allowed} />
      <main id="main" className="min-w-0 flex-1 px-4 py-6 lg:px-12 lg:py-9">
        <Outlet />
      </main>
      <UnsavedGuard />
    </div>
  )
}

function AdminSidebar({ name, sections }: { name: string; sections: readonly AdminSection[] }) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  return (
    <aside
      className="bg-neutral-900 px-3 py-2 text-white lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:shrink-0 lg:overflow-y-auto lg:p-4 lg:[scrollbar-color:var(--color-neutral-700)_transparent] lg:[scrollbar-width:thin]"
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          setOpen(false)
          toggle.current?.focus()
        }
      }}
    >
      <div className="flex items-center justify-between">
        <Link to="/admin" className="flex items-baseline gap-2 px-3" onClick={() => setOpen(false)}>
          <Logo />
          <span className="text-xs font-medium text-neutral-400">Quản trị</span>
        </Link>
        <IconButton
          tone="inverse"
          ref={toggle}
          aria-expanded={open}
          aria-controls="admin-menu"
          label={open ? 'Đóng menu quản trị' : 'Mở menu quản trị'}
          className="lg:hidden"
          onClick={() => setOpen(!open)}
        >
          <Icon name={open ? 'close' : 'menu'} className="size-6" />
        </IconButton>
      </div>
      <div
        id="admin-menu"
        className={`mt-3 space-y-3 lg:mt-4 lg:block lg:space-y-4 ${open ? 'block' : 'hidden'}`}
      >
        <AdminNav sections={sections} onNavigate={() => setOpen(false)} />
        <StaffFooter name={name} />
      </div>
    </aside>
  )
}

/** Menu kèm số việc đang chờ: đơn chưa xác nhận (đen), size sắp hết (đỏ). Bằng 0 thì không hiện. */
function AdminNav({
  sections,
  onNavigate,
}: {
  sections: readonly AdminSection[]
  onNavigate: () => void
}) {
  const { pending } = useOrderCounts(useCan('order:manage'))
  const lowStock = useLowStockCount(useCan('stock:view')).data
  const badges = {
    pending: { count: pending, unit: 'đơn chờ xác nhận', color: 'bg-neutral-600' },
    lowStock: { count: lowStock, unit: 'size sắp hết', color: 'bg-accent' },
  }
  return (
    <nav aria-label="Quản trị">
      <ul className="flex flex-col gap-0.5">
        {sections.map(({ to, label, icon, badge }) => {
          const { count = 0, unit, color } = badge ? badges[badge] : {}
          return (
            <li key={to}>
              <NavLink
                to={to}
                onClick={onNavigate}
                end={to === '/admin'}
                className={`${NAV_ITEM} aria-[current=page]:bg-neutral-700 aria-[current=page]:text-white aria-[current=page]:shadow-[inset_3px_0_var(--color-brand)]`}
              >
                <Icon name={icon} className="size-5" />
                {label}
                {count > 0 && (
                  <span
                    className={`ml-auto rounded-full px-1.5 py-0.5 text-xs text-white ${color}`}
                  >
                    {count}
                    <span className="sr-only"> {unit}</span>
                  </span>
                )}
              </NavLink>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Dưới menu: về cửa hàng, nhân viên đang đăng nhập và nút đăng xuất. */
function StaffFooter({ name }: { name: string }) {
  const logout = useLogout()
  return (
    <div className="max-lg:flex max-lg:items-center max-lg:justify-between lg:space-y-2">
      <Link to="/" className={NAV_ITEM}>
        <Icon name="external" className="size-5" />
        Xem cửa hàng
      </Link>
      <div className="flex min-w-0 items-center gap-3 border-neutral-700 px-3 text-sm lg:border-t lg:pt-3">
        <span
          aria-hidden="true"
          className="hidden lg:grid size-8 shrink-0 place-items-center rounded-full bg-neutral-700 text-xs font-medium"
        >
          {name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="hidden lg:block truncate font-medium">{name}</span>
          <TextButton
            tone="underline"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
            className="max-lg:min-h-11 text-sm text-neutral-300"
          >
            Đăng xuất
          </TextButton>
        </span>
      </div>
    </div>
  )
}

function Forbidden() {
  return (
    <main id="main" className="mx-auto max-w-xl space-y-6 px-6 py-30 text-center">
      <title>Không có quyền | Stride</title>
      <p aria-hidden="true" className="font-display-caps text-8xl text-neutral-200">
        403
      </p>
      <h1 className="text-3xl font-semibold">Bạn không có quyền vào trang quản trị</h1>
      <p className="text-neutral-600">Trang này chỉ dành cho nhân viên Stride.</p>
      <Link to="/" className="inline-block font-medium underline underline-offset-4">
        Về trang chủ
      </Link>
    </main>
  )
}
