import { Link } from 'react-router'

interface Crumb {
  label: string
  /** Không có thì là chữ thường (mục cuối). */
  to?: string
}

/** Đường dẫn từ ngoài vào trong. */
export function Breadcrumb({
  items,
  separator = '/',
  className = '',
}: {
  items: Crumb[]
  separator?: string
  className?: string
}) {
  return (
    <nav aria-label="Đường dẫn" className={`text-neutral-500 ${className}`}>
      {/* Luôn một hàng: mục cuối (tên sản phẩm) bị cắt bớt khi không đủ chỗ */}
      <ol className="flex">
        {items.map(({ label, to }, index) => (
          <li
            key={to ?? label}
            className="shrink-0 last:min-w-0 last:shrink max-md:inline-flex max-md:min-h-11 max-md:items-center"
          >
            {index > 0 && <span aria-hidden="true">&nbsp;{separator}&nbsp;</span>}
            {to === undefined ? (
              <span className="inline-block max-w-full truncate align-bottom">{label}</span>
            ) : (
              <Link
                to={to}
                className="hover:text-ink max-md:inline-flex max-md:min-h-11 max-md:items-center"
              >
                {label}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
