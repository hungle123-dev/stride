import { NavLink } from 'react-router'
import { TextButton } from '@/components/actions/text-button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { useLogout, useSession } from '@/features/auth/api/use-session.ts'
import { ACCOUNT_LINKS } from '@/features/auth/utils/account-links.ts'

/**
 * Cột trái các trang tài khoản: lời chào, liên kết tới từng trang, đăng xuất. Đăng xuất xong thì
 * `RequireLogin` tự đưa khách sang trang đăng nhập.
 */
export function AccountNav() {
  const { user } = useSession()
  const logout = useLogout()
  return (
    <nav aria-label="Mục tài khoản" className="space-y-6">
      {user && (
        <p>
          <span className="block text-sm text-neutral-500">Xin chào</span>
          <span className="block text-2xl font-medium">{user.fullName}</span>
        </p>
      )}
      <ul className="flex gap-1 overflow-x-auto lg:flex-col">
        {ACCOUNT_LINKS.map(({ to, label, icon }) => (
          <li key={to} className="shrink-0">
            <NavLink
              to={to}
              className="flex h-12 items-center gap-3 rounded-lg px-4 font-medium text-neutral-500 hover:bg-neutral-100 aria-[current=page]:bg-neutral-100 aria-[current=page]:text-ink"
            >
              <Icon name={icon} className="size-5" />
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
      <TextButton
        tone="muted"
        disabled={logout.isPending}
        onClick={() => logout.mutate()}
        className="h-11 px-4"
      >
        Đăng xuất
      </TextButton>
    </nav>
  )
}
