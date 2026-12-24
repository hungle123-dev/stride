import { Link } from 'react-router'
import type { Crumb } from '@/features/catalog/index.ts'

export function ListingBreadcrumb({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <nav aria-label="Đường dẫn" className="pb-1 text-sm text-neutral-500">
      <ol className="flex flex-wrap">
        {[{ label: 'Trang chủ', to: '/' }, ...crumbs].map(({ label, to }, index) => (
          <li key={to}>
            {index > 0 && <span aria-hidden="true">&nbsp;/&nbsp;</span>}
            <Link to={to} className="hover:text-ink">
              {label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  )
}
