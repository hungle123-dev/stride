import { Link } from 'react-router'
import {
  productListPath,
  type CategoryNode,
  type MenuGender,
  type Sport,
} from '@/features/catalog/index.ts'

interface MenuLink {
  label: string
  to: string
}

interface MenuColumn {
  title: string
  /** Có thì tiêu đề cột cũng là liên kết. */
  to?: string
  links: MenuLink[]
}

interface GenderPanelProps {
  gender: MenuGender
  label: string
  categories: CategoryNode[]
  sports: Sport[]
  onNavigate: () => void
}

/** Bảng mở ra dưới một mục giới tính của menu chính. */
export function GenderPanel({ gender, label, categories, sports, onNavigate }: GenderPanelProps) {
  return (
    <div className="mx-auto grid max-w-6xl grid-cols-5 gap-12 px-12 pt-9 pb-15">
      {menuColumns({ gender, label, categories, sports }).map(({ title, to, links }) => (
        <div key={title}>
          <h3 className="mb-4 font-medium">
            {to === undefined ? (
              title
            ) : (
              <Link to={to} onClick={onNavigate}>
                {title}
              </Link>
            )}
          </h3>
          <ul className="space-y-2.5 text-sm font-medium">
            {links.map((link) => (
              <li key={link.to}>
                <Link to={link.to} onClick={onNavigate} className="hover:text-neutral-500">
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}

function menuColumns({
  gender,
  label,
  categories,
  sports,
}: Omit<GenderPanelProps, 'onNavigate'>): MenuColumn[] {
  const name = label.toLowerCase()
  return [
    {
      title: 'Nổi bật',
      links: [
        { label: 'Hàng mới về', to: productListPath({ gender, sort: 'newest' }) },
        { label: `Sale cho ${name}`, to: productListPath({ gender, onSale: 'true' }) },
        { label: `Tất cả hàng ${name}`, to: productListPath({ gender }) },
      ],
    },
    ...categories.map((root) => ({
      title: root.name,
      to: productListPath({ gender, category: root.slug }),
      links: root.children.map((child) => ({
        label: child.name,
        to: productListPath({ gender, category: child.slug }),
      })),
    })),
    {
      title: 'Theo môn',
      links: sports.map((sport) => ({
        label: sport.name,
        to: productListPath({ gender, sport: sport.slug }),
      })),
    },
  ]
}
