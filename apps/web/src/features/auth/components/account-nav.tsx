import { NavLink } from 'react-router'
import { Icon } from '@/components/ui/icon.tsx'
import { useSession, useSignOut } from '@/features/auth/api/use-session.ts'
import { ACCOUNT_LINKS } from '@/features/auth/utils/account-links.ts'

/**
 * Cột trái các trang tài khoản: lời chào, liên kết tới từng trang, đăng xuất.
 */
export function AccountNav() {
  const { user } = useSession()
  const { signOut, isPending: signingOut } = useSignOut()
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
      <button
        type="button"
        disabled={signingOut}
        onClick={signOut}
        className="h-11 px-4 font-medium text-neutral-500 hover:text-ink"
      >
        Đăng xuất
      </button>
    </nav>
  )
}
