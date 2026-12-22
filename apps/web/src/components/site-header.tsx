import { Link, NavLink } from 'react-router'

// Mega menu (WEB-01, M1) sẽ mở từ các mục này; hiện chỉ là liên kết.
const MENU = [
  { label: 'Nam', to: '/nam' },
  { label: 'Nữ', to: '/nu' },
  { label: 'Trẻ em', to: '/tre-em' },
  { label: 'Sale', to: '/sale' },
]

export function SiteHeader() {
  return (
    <header className="border-b border-neutral-200 bg-white">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4">
        <Link to="/" className="text-xl font-black tracking-tight">
          STRIDE
        </Link>
        <nav aria-label="Danh mục chính">
          <ul className="flex gap-6 text-sm font-medium">
            {MENU.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  className={({ isActive }) =>
                    isActive ? 'underline underline-offset-8' : 'hover:underline'
                  }
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="w-16" aria-hidden="true" />
      </div>
    </header>
  )
}
