import { NavLink, useNavigate } from 'react-router'
import { TextButton } from '@/components/actions/text-button.tsx'
import { useLogout } from '@/features/auth/api/use-session.ts'
import { ACCOUNT_LINKS } from '@/features/auth/utils/account-links.ts'

const ROW =
  'flex h-12 lg:w-full items-center px-1 lg:px-3 text-xs sm:text-sm font-medium whitespace-nowrap'

/** Cột trái các trang tài khoản và đăng xuất. */
export function AccountNav() {
  const logout = useLogout()
  const navigate = useNavigate()
  // Đăng xuất là rời đi: về trang chủ, không phải trang đăng nhập hẹn quay lại đây.
  // Máy chủ không nhận thì ở lại, `RequireLogin` đưa sang trang đăng nhập kèm câu báo
  const leave = () =>
    void logout.mutateAsync().then(
      () => navigate('/'),
      () => undefined,
    )
  return (
    <nav
      aria-label="Mục tài khoản"
      className="flex items-center gap-3 overflow-x-auto max-lg:border-b max-lg:border-neutral-200 lg:block"
    >
      <ul className="flex grow justify-between gap-2 lg:gap-0 lg:flex-col">
        {ACCOUNT_LINKS.map(({ to, label }) => (
          <li key={to} className="shrink-0 lg:border-b lg:border-neutral-200">
            <NavLink
              to={to}
              end={to === '/tai-khoan'}
              className={`${ROW} border-ink hover:bg-neutral-100 aria-[current=page]:border-b-3 aria-[current=page]:font-bold lg:aria-[current=page]:border-b-0 lg:aria-[current=page]:border-l-3`}
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
      <TextButton tone="muted" disabled={logout.isPending} onClick={leave} className={ROW}>
        Đăng xuất
      </TextButton>
    </nav>
  )
}
