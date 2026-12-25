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
      <ol className="flex flex-wrap">
        {items.map(({ label, to }, index) => (
          <li key={to ?? label} className="max-md:inline-flex max-md:min-h-11 max-md:items-center">
            {index > 0 && <span aria-hidden="true">&nbsp;{separator}&nbsp;</span>}
            {to === undefined ? (
              label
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
