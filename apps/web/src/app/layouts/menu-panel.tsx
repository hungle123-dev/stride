import { Link } from 'react-router'
import type { CategoryNode, Sport } from '@/features/catalog/index.ts'
import { menuColumns } from './menu-columns.ts'
import type { MenuTab } from './menu-tabs.ts'

interface MenuPanelProps {
  tab: MenuTab
  categories: CategoryNode[]
  sports: Sport[]
  onNavigate: () => void
}

/** Bảng mở ra dưới một mục của menu chính: các cột canh giữa, tiêu đề đen, liên kết xám. */
export function MenuPanel({ tab, categories, sports, onNavigate }: MenuPanelProps) {
  return (
    // Nền trắng hiện ngay, chỉ nội dung trượt nhẹ: lướt qua các mục thì bảng không chớp
    <div className="flex justify-center gap-12 px-12 pt-9 pb-15 starting:-translate-y-2 starting:opacity-0 motion-safe:transition motion-safe:duration-200 xl:gap-21">
      {menuColumns(tab, categories, sports).map(({ title, links }) => (
        <div key={title} className="min-w-36">
          <h3 className="mb-4 font-medium">{title}</h3>
          <ul className="space-y-2.5 text-sm font-medium">
            {links.map(({ label, to }) => (
              <li key={to}>
                <Link to={to} onClick={onNavigate} className="text-neutral-500 hover:text-ink">
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  )
}
