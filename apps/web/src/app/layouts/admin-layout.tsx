import { Link, NavLink, Outlet } from 'react-router'
import { TextButton } from '@/components/actions/text-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { Logo } from '@/components/display/logo.tsx'
import { SkipLink } from '@/components/navigation/skip-link.tsx'
import { DEFAULT_THRESHOLD, useLowStock, useOrderCounts } from '@/features/admin/index.ts'
import { useLogout, useSession } from '@/features/auth/index.ts'
import { ADMIN_SECTIONS } from './admin-sections.ts'

const NAV_ITEM =
  'flex h-11 items-center gap-3 rounded-md px-3 text-sm font-medium whitespace-nowrap text-neutral-300 hover:bg-neutral-800 hover:text-white'

/**
 * Khung `/admin` (WEB-13): chỉ nhân viên vào được. API vẫn tự chặn mọi route `/admin`; kiểm ở
 * đây để khách thấy lời giải thích thay vì một loạt lỗi 403. Mật độ `compact` (index.css) làm ô
 * nhập, nút thấp hơn trang khách.
 */
export function AdminLayout() {
  // RequireLogin ở router đã chờ xong phiên và chặn khách chưa đăng nhập
  const { user } = useSession()
  if (user?.role !== 'ADMIN') return <Forbidden />

  return (
    <div data-density="compact" className="min-h-dvh bg-neutral-50 md:flex">
      <SkipLink />
      <aside className="flex flex-col gap-6 bg-neutral-900 p-4 text-white md:sticky md:top-0 md:h-dvh md:w-60 md:shrink-0 md:py-6">
        <Link to="/admin" className="flex items-baseline gap-2 px-3">
          <Logo />
          <span className="text-xs font-medium text-neutral-400">Quản trị</span>
        </Link>
        <AdminNav />
        <StaffFooter name={user.fullName} />
      </aside>
      <main id="main" className="min-w-0 flex-1 px-4 py-6 md:px-12 md:py-9">
        <Outlet />
      </main>
    </div>
  )
}

/** Menu kèm số việc đang chờ: đơn chưa xác nhận (đen), size sắp hết (đỏ). Bằng 0 thì không hiện. */
function AdminNav() {
  const { pending } = useOrderCounts()
  const lowStock = useLowStock(DEFAULT_THRESHOLD, 1).data?.meta.total
  const badges = {
    pending: { count: pending, unit: 'đơn chờ xác nhận', color: 'bg-neutral-600' },
    lowStock: { count: lowStock, unit: 'size sắp hết', color: 'bg-accent' },
  }
  return (
    <nav aria-label="Quản trị">
      <ul className="flex gap-1 overflow-x-auto md:flex-col">
        {ADMIN_SECTIONS.map(({ to, label, icon, badge }) => {
          const { count = 0, unit, color } = badge ? badges[badge] : {}
          return (
            <li key={to}>
              <NavLink
                to={to}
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
    <div className="space-y-3">
      <Link to="/" className={NAV_ITEM}>
        <Icon name="external" className="size-5" />
        Xem cửa hàng
      </Link>
      <div className="flex items-center gap-3 border-t border-neutral-700 px-3 pt-4 text-sm">
        <span
          aria-hidden="true"
          className="grid size-8 shrink-0 place-items-center rounded-full bg-neutral-700 text-xs font-medium"
        >
          {name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-medium">{name}</span>
          <TextButton
            tone="underline"
            disabled={logout.isPending}
            onClick={() => logout.mutate()}
            className="text-xs text-neutral-400"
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
      <h1 className="text-3xl font-medium">Bạn không có quyền vào trang quản trị</h1>
      <p className="text-neutral-600">Trang này chỉ dành cho nhân viên Stride.</p>
      <Link to="/" className="inline-block font-medium underline underline-offset-4">
        Về trang chủ
      </Link>
    </main>
  )
}
