import { Link } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Icon, type IconName } from '@/components/display/icon.tsx'
import { useSession } from '@/features/auth/index.ts'

const SHORTCUTS: { to: string; label: string; icon: IconName }[] = [
  { to: '/gio-hang', label: 'Giỏ hàng', icon: 'bag' },
  { to: '/tai-khoan/don-hang', label: 'Đơn hàng', icon: 'box' },
  { to: '/tai-khoan/yeu-thich', label: 'Yêu thích', icon: 'heart' },
]

/** Phần tài khoản cuối menu: màn hẹp không có dải tiện ích nên lối vào nằm ở đây. */
export function MobileAccountLinks({ onNavigate }: { onNavigate: () => void }) {
  const { user, isPending } = useSession()
  const links =
    (user?.permissions.length ?? 0) > 0
      ? [...SHORTCUTS, { to: '/admin', label: 'Quản trị', icon: 'home' } as const]
      : SHORTCUTS
  return (
    <div className="space-y-9 pt-9">
      {!isPending && user === null && (
        <div className="space-y-4">
          <p className="text-xl font-medium text-neutral-500">
            Tạo tài khoản để lưu địa chỉ, giữ yêu thích và theo dõi đơn.
          </p>
          <div className="flex gap-2">
            <ButtonLink to="/dang-ky" onClick={onNavigate}>
              Tạo tài khoản
            </ButtonLink>
            <ButtonLink to="/dang-nhap" variant="secondary" onClick={onNavigate}>
              Đăng nhập
            </ButtonLink>
          </div>
        </div>
      )}
      <ul className="space-y-2 font-medium">
        {links.map(({ to, label, icon }) => (
          <li key={to}>
            <Link to={to} onClick={onNavigate} className="flex h-11 items-center gap-4">
              <Icon name={icon} />
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
