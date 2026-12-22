import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router'
import { AccountMenu, useSession } from '../auth/index.ts'
import { ADMIN_SECTIONS } from './admin-sections.ts'

/**
 * Khung `/admin` (WEB-13): chỉ nhân viên vào được. API vẫn tự chặn mọi route `/admin`; kiểm ở
 * đây để khách thấy lời giải thích thay vì một loạt lỗi 403.
 */
export function AdminLayout() {
  const { user, isPending } = useSession()
  const location = useLocation()

  if (isPending) return <p className="p-8">Đang tải…</p>
  if (user === null) {
    const back = encodeURIComponent(`${location.pathname}${location.search}`)
    return <Navigate to={`/dang-nhap?tiep=${back}`} replace />
  }
  if (user.role !== 'ADMIN') return <Forbidden />

  return (
    <div className="flex min-h-dvh flex-col bg-neutral-50 text-neutral-900">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:bg-white focus:p-2"
      >
        Bỏ qua tới nội dung chính
      </a>
      <header className="border-b border-neutral-200 bg-white">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
          <Link to="/admin" className="font-black tracking-tight">
            STRIDE <span className="font-medium text-neutral-500">Quản trị</span>
          </Link>
          <div className="flex items-center gap-4">
            <Link to="/" className="text-sm hover:underline">
              Về cửa hàng
            </Link>
            <AccountMenu />
          </div>
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 md:flex-row">
        <nav aria-label="Quản trị" className="md:w-48 md:shrink-0">
          <ul className="flex gap-2 overflow-x-auto md:flex-col">
            {ADMIN_SECTIONS.map((section) => (
              <li key={section.to}>
                <NavLink
                  to={section.to}
                  className="block rounded px-3 py-2 text-sm whitespace-nowrap hover:bg-neutral-200 aria-[current=page]:bg-neutral-900 aria-[current=page]:text-white"
                >
                  {section.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <main id="main" className="min-w-0 flex-1">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function Forbidden() {
  return (
    <main id="main" className="mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
      <title>Không có quyền | Stride</title>
      <p className="text-sm font-medium text-neutral-500">403</p>
      <h1 className="text-2xl font-bold">Bạn không có quyền vào trang quản trị</h1>
      <p>Trang này chỉ dành cho nhân viên Stride.</p>
      <Link to="/" className="inline-block underline">
        Về trang chủ
      </Link>
    </main>
  )
}
