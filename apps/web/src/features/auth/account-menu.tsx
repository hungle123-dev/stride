import { useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { loginPath } from './auth-links.ts'
import { useLogout, useSession } from './use-session.ts'

/** Chưa đăng nhập: liên kết "Đăng nhập" kèm trang đang xem để quay lại. Đã đăng nhập: tên và menu. */
export function AccountMenu() {
  const { user, isPending } = useSession()
  const logout = useLogout()
  const details = useRef<HTMLDetailsElement>(null)
  const location = useLocation()

  // Chưa biết đã đăng nhập chưa: giữ chỗ để header không nhảy
  if (isPending) return <span className="inline-block w-24" aria-hidden="true" />

  if (user === null) {
    return (
      <Link to={loginPath(location)} className="text-sm font-medium hover:underline">
        Đăng nhập
      </Link>
    )
  }

  return (
    <details ref={details} className="relative">
      <summary className="cursor-pointer list-none text-sm font-medium hover:underline">
        <span className="sr-only">Tài khoản: </span>
        {user.fullName}
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-44 rounded border border-neutral-200 bg-white py-1 shadow-lg">
        {user.role === 'ADMIN' && (
          <Link
            to="/admin"
            className="block px-4 py-2 text-sm hover:bg-neutral-100"
            onClick={() => details.current?.removeAttribute('open')}
          >
            Quản trị
          </Link>
        )}
        <Link
          to="/tai-khoan/don-hang"
          className="block px-4 py-2 text-sm hover:bg-neutral-100"
          onClick={() => details.current?.removeAttribute('open')}
        >
          Đơn của tôi
        </Link>
        <Link
          to="/tai-khoan/yeu-thich"
          className="block px-4 py-2 text-sm hover:bg-neutral-100"
          onClick={() => details.current?.removeAttribute('open')}
        >
          Yêu thích
        </Link>
        <Link
          to="/tai-khoan/dia-chi"
          className="block px-4 py-2 text-sm hover:bg-neutral-100"
          onClick={() => details.current?.removeAttribute('open')}
        >
          Sổ địa chỉ
        </Link>
        <button
          type="button"
          className="block w-full px-4 py-2 text-left text-sm hover:bg-neutral-100"
          disabled={logout.isPending}
          onClick={() => {
            logout.mutate()
            details.current?.removeAttribute('open')
          }}
        >
          Đăng xuất
        </button>
      </div>
    </details>
  )
}
