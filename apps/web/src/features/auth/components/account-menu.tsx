import { Link, useLocation } from 'react-router'
import { TextButton } from '@/components/actions/text-button.tsx'
import { Menu } from '@/components/overlays/menu.tsx'
import { useSession } from '@/features/auth/api/use-session.ts'
import { useSignOut } from '@/features/auth/api/use-sign-out.ts'
import { ACCOUNT_LINKS } from '@/features/auth/utils/account-links.ts'
import { loginPath, registerPath } from '@/features/auth/utils/auth-links.ts'

const ITEM = 'block px-4 py-2 text-sm hover:bg-neutral-100'

/**
 * Góc phải dải tiện ích. Chưa đăng nhập: "Tham gia", "Đăng nhập", kèm trang đang xem để quay lại.
 * Đã đăng nhập: tên và menu tài khoản.
 */
export function AccountMenu() {
  const { user, isPending } = useSession()
  const { signOut, isPending: leaving } = useSignOut()
  const location = useLocation()

  // Chưa biết đã đăng nhập chưa: giữ chỗ để header không nhảy
  if (isPending) return <span className="inline-block w-24" aria-hidden="true" />

  if (user === null) {
    return (
      <nav aria-label="Đăng nhập và đăng ký" className="ml-auto flex shrink-0 items-center gap-3">
        <Link to={registerPath(location)} className="hover:text-neutral-300">
          Tạo tài khoản
        </Link>
        <span aria-hidden="true">|</span>
        <Link to={loginPath(location)} className="hover:text-neutral-300">
          Đăng nhập
        </Link>
      </nav>
    )
  }

  const links =
    user.permissions.length > 0
      ? [{ to: '/admin', label: 'Quản trị' }, ...ACCOUNT_LINKS]
      : ACCOUNT_LINKS
  return (
    <Menu
      className="ml-auto shrink-0"
      trigger={
        <>
          <span className="sr-only">Tài khoản: </span>
          <span className="block max-w-48 truncate">
            <span aria-hidden="true">Chào, </span>
            {user.fullName}
          </span>
        </>
      }
    >
      {links.map(({ to, label }) => (
        <Link key={to} to={to} className={ITEM}>
          {label}
        </Link>
      ))}
      <TextButton className={`${ITEM} w-full text-left`} disabled={leaving} onClick={signOut}>
        Đăng xuất
      </TextButton>
    </Menu>
  )
}
