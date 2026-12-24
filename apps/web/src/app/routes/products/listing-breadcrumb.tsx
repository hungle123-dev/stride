import { Breadcrumb } from '@/components/navigation/breadcrumb.tsx'
import type { Crumb } from '@/features/catalog/index.ts'

export function ListingBreadcrumb({ crumbs }: { crumbs: Crumb[] }) {
  return (
    <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, ...crumbs]} className="pb-1 text-sm" />
  )
}
