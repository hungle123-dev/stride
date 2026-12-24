import {
  GENDER_MENU,
  productListPath,
  type CategoryNode,
  type Sport,
} from '@/features/catalog/index.ts'
import type { MenuTab } from './menu-tabs.ts'

interface MenuLink {
  label: string
  to: string
}

export interface MenuColumn {
  title: string
  links: MenuLink[]
}

/** Các cột trong bảng của một mục, lấy từ danh mục và môn thể thao có thật. */
export function menuColumns(tab: MenuTab, categories: CategoryNode[], sports: Sport[]) {
  const { filter } = tab
  const link = (label: string, extra: Record<string, string>): MenuLink => ({
    label,
    to: productListPath({ ...filter, ...extra }),
  })
  const byCategory: MenuColumn[] = categories.map((root) => ({
    title: root.name,
    links: [
      link(`Tất cả ${root.name.toLowerCase()}`, { category: root.slug }),
      ...root.children.map((child) => link(child.name, { category: child.slug })),
    ],
  }))
  const bySport: MenuColumn = {
    title: 'Theo môn',
    links: sports.map((sport) => link(sport.name, { sport: sport.slug })),
  }
  const byGender = (title: string, all: string): MenuColumn => ({
    title,
    links: [
      link(all, {}),
      ...GENDER_MENU.map(({ gender, label }) => link(`Cho ${label.toLowerCase()}`, { gender })),
    ],
  })

  if (tab.id === 'new') return [byGender('Mới về', 'Tất cả hàng mới'), ...byCategory, bySport]
  // Hàng giảm giá ít: chia tới từng môn hay danh mục con thì nhiều liên kết mở ra trang trống
  if (tab.id === 'sale') {
    const roots = categories.map((root) => link(root.name, { category: root.slug }))
    return [
      byGender('Đang giảm giá', 'Tất cả hàng giảm giá'),
      { title: 'Theo nhóm hàng', links: roots },
    ]
  }
  const name = tab.label.toLowerCase()
  const featured: MenuColumn = {
    title: 'Nổi bật',
    links: [
      link('Hàng mới về', { sort: 'newest' }),
      link(`Sale cho ${name}`, { onSale: 'true' }),
      link(`Tất cả hàng ${name}`, {}),
    ],
  }
  return [featured, ...byCategory, bySport]
}
