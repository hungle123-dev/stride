// API công khai của tính năng (ADR-0016): trang ở app/ và tính năng khác chỉ import qua file này.
import { lazy } from 'react'

export { ActiveFilters } from './components/active-filters.tsx'
export { ColorwayPicker } from './components/colorway-picker.tsx'
export type { SetParams } from './components/filter-sidebar.tsx'
export { ProductCard } from './components/product-card.tsx'
export { IMAGE_BOX, ProductGallery } from './components/product-gallery.tsx'
export { ProductRail } from './components/product-rail.tsx'
export { ShopByCategory } from './components/shop-by-category.tsx'
export { ShopByGender } from './components/shop-by-gender.tsx'
export { ShopBySport } from './components/shop-by-sport.tsx'
export { SizeGrid } from './components/size-grid.tsx'
export { SizeGuide } from './components/size-guide.tsx'
export { useCategories } from './api/use-categories.ts'
export { useFacets, useProduct, useProducts } from './api/use-products.ts'
export { useSports } from './api/use-sports.ts'
export type { CategoryNode } from './api/categories-api.ts'
export type { Colorway, ProductDetail, StockStatus } from './api/products-api.ts'
export type { Sport } from './api/sports-api.ts'
export {
  GENDER_MENU,
  productDetailPath,
  productListPath,
  type MenuGender,
} from './utils/catalog-links.ts'
export { listingTitle, type Crumb } from './utils/listing-title.ts'
export {
  activeFilterCount,
  apiQuery,
  clearFilters,
  facetQuery,
  toggleValue,
  type MultiKey,
} from './utils/listing-params.ts'

/**
 * Tải riêng: cột bộ lọc rộng cố định và vốn phải chờ số đếm từ API, nên hiện sau một nhịp không làm
 * lưới sản phẩm nhảy.
 */
export const FilterSidebar = lazy(async () => ({
  default: (await import('./components/filter-sidebar.tsx')).FilterSidebar,
}))
