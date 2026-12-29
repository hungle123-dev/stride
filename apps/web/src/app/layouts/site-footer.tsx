import { Link } from 'react-router'
import { Logo } from '@/components/display/logo.tsx'
import { GENDER_MENU, productListPath } from '@/features/catalog/index.ts'
import { SupportButton } from '@/features/support/index.ts'

// Tính một lần khi tải trang; render thuần, không đọc đồng hồ (react/purity).
const YEAR = new Date().getFullYear()

// Chỉ trỏ tới trang có thật, không đặt liên kết giả.
// Tên khác với menu tài khoản trên header, để mỗi tên liên kết chỉ dẫn tới một chỗ
const COLUMNS = [
  {
    title: 'Mua sắm',
    links: [
      { to: productListPath({ sort: 'newest' }), label: 'Hàng mới' },
      ...GENDER_MENU.map(({ gender, label }) => ({
        to: productListPath({ gender }),
        label: `Hàng ${label.toLowerCase()}`,
      })),
      { to: productListPath({ onSale: 'true' }), label: 'Đang giảm giá' },
    ],
  },
  {
    title: 'Hỗ trợ',
    links: [{ to: '/tai-khoan/don-hang', label: 'Tra cứu đơn hàng' }],
    extra: <SupportButton label="Giao hàng và trả hàng" tone="inverse" />,
  },
  {
    title: 'Tài khoản',
    links: [
      { to: '/tai-khoan/yeu-thich', label: 'Yêu thích' },
      { to: '/tai-khoan/dia-chi', label: 'Địa chỉ giao hàng' },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="mt-12 bg-ink px-6 pt-9 pb-6 lg:px-12 text-white">
      <div className="grid gap-9 sm:grid-cols-2 lg:grid-cols-5">
        {COLUMNS.map(({ title, links, extra }) => (
          <nav key={title} aria-label={title}>
            <h2 className="mb-4 font-semibold">{title}</h2>
            <ul className="text-sm font-medium text-neutral-300 md:space-y-3">
              {links.map(({ to, label }) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="hover:text-white max-md:inline-flex max-md:min-h-11 max-md:items-center"
                  >
                    {label}
                  </Link>
                </li>
              ))}
              {extra && <li>{extra}</li>}
            </ul>
          </nav>
        ))}
        <div className="space-y-3 lg:col-span-2 lg:text-right">
          <Logo className="h-7 lg:ml-auto" />
          <p className="text-sm text-neutral-300 lg:ml-auto lg:max-w-xs">
            Đồ thể thao chính hãng cho chạy bộ, tập luyện và sân bóng. Thanh toán khi nhận hàng hoặc
            qua VNPay.
          </p>
          <p className="text-sm font-medium">Việt Nam · VND</p>
        </div>
      </div>
      <p className="mt-15 border-t border-neutral-700 pt-6 text-xs text-neutral-400">
        © {YEAR} Stride. Bảo lưu mọi quyền.
      </p>
    </footer>
  )
}
