import { GENDER_MENU } from '@/features/catalog/index.ts'

/** Một mục của menu chính; `filter` là trang danh sách mở ra khi bấm thẳng vào mục. */
export interface MenuTab {
  id: string
  label: string
  filter: Record<string, string>
}

export const MENU_TABS: readonly MenuTab[] = [
  { id: 'new', label: 'Mới & Nổi bật', filter: { sort: 'newest' } },
  ...GENDER_MENU.map(({ gender, label }) => ({ id: gender, label, filter: { gender } })),
  { id: 'sale', label: 'Sale', filter: { onSale: 'true' } },
]
