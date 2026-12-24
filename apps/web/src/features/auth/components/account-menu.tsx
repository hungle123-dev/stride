import { useRef } from 'react'
import { Link, useLocation } from 'react-router'
import { useLogout, useSession } from '@/features/auth/api/use-session.ts'
import { loginPath, registerPath } from '@/features/auth/utils/auth-links.ts'

const ITEM = 'block px-4 py-2 text-sm hover:bg-neutral-100'
const LINKS = [
  { to: '/tai-khoan/don-hang', label: 'Đơn của tôi' },
  { to: '/tai-khoan/yeu-thich', label: 'Yêu thích' },
  { to: '/tai-khoan/dia-chi', label: 'Sổ địa chỉ' },
]

/**
 * Góc phải dải tiện ích. Chưa đăng nhập: "Tham gia", "Đăng nhập", kèm trang đang xem để quay lại.
 * Đã đăng nhập: tên và menu tài khoản.
 */
export function AccountMenu() {
  const { user, isPending } = useSession()
  const logout = useLogout()
  const details = useRef<HTMLDetailsElement>(null)
  const location = useLocation()
  const close = () => details.current?.removeAttribute('open')

  // Chưa biết đã đăng nhập chưa: giữ chỗ để header không nhảy
  if (isPending) return <span className="inline-block w-24" aria-hidden="true" />

  if (user === null) {
    return (
      <nav aria-label="Tài khoản" className="ml-auto flex shrink-0 items-center gap-3">
        <Link to={registerPath(location)} className="hover:text-neutral-500">
          Tham gia
        </Link>
        <span aria-hidden="true">|</span>
        <Link to={loginPath(location)} className="hover:text-neutral-500">
          Đăng nhập
        </Link>
      </nav>
    )
  }

  const links = user.role === 'ADMIN' ? [{ to: '/admin', label: 'Quản trị' }, ...LINKS] : LINKS
  return (
    <details ref={details} className="relative ml-auto shrink-0">
      <summary className="cursor-pointer list-none hover:text-neutral-500">
        <span className="sr-only">Tài khoản: </span>
        <span aria-hidden="true">Chào, </span>
        {user.fullName}
      </summary>
      <div className="absolute right-0 z-30 mt-2 w-52 rounded-xl bg-white py-2 shadow-float">
        {links.map(({ to, label }) => (
          <Link key={to} to={to} className={ITEM} onClick={close}>
            {label}
          </Link>
        ))}
        <button
          type="button"
          className={`${ITEM} w-full text-left`}
          disabled={logout.isPending}
          onClick={() => {
            logout.mutate()
            close()
          }}
        >
          Đăng xuất
        </button>
      </div>
    </details>
  )
}
