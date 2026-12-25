// API công khai của tính năng (ADR-0016): trang ở app/ và tính năng khác chỉ import qua file này.
export { ColorwaySection } from './components/colorway-section.tsx'
export { StockTable } from './components/stock-table.tsx'
export { OrderActions } from './components/order-actions.tsx'
export { OrderFilterForm } from './components/order-filter-form.tsx'
export { OrderQuickFilters } from './components/order-quick-filters.tsx'
export { OrderBulkList } from './components/order-bulk-list.tsx'
export { ProductForm } from './components/product-form.tsx'
export { ProductsTable } from './components/products-table.tsx'
export {
  useAdminOrder,
  useAdminOrders,
  useLatestOrders,
  useOrderCounts,
} from './api/use-admin-orders.ts'
export { useAdminProduct, useAdminProducts, useProductMutations } from './api/use-admin-products.ts'
export { useAdminReviews, useSetReviewHidden } from './api/use-admin-reviews.ts'
export { useLowStock, useSkus } from './api/use-inventory.ts'
export { DEFAULT_THRESHOLD } from './api/admin-inventory-api.ts'
export type { AdminProduct } from './api/admin-products-api.ts'
export type { AdminOrderFilters } from './api/admin-orders-api.ts'
export type { AdminReview, AdminReviewFilters } from './api/admin-reviews-api.ts'
export { RefundList } from './components/refund-list.tsx'
export { adminPaymentLabel, PAYMENT_METHOD_SHORT } from './utils/admin-payment.ts'
export type { AdminOrderDetail } from './api/admin-orders-api.ts'
export { PromoCodeForm } from './components/promo-code-form.tsx'
export { PromoCodeTable } from './components/promo-code-table.tsx'
export { usePromoCodes } from './api/admin-promo-api.ts'
export { useDashboard } from './api/dashboard-api.ts'
export { SalesPanel } from './components/sales-panel.tsx'
export { BestSellers, WorkQueue } from './components/work-queue.tsx'
export { useAdminReturns } from './api/use-admin-returns.ts'
export type { AdminReturn } from './api/admin-returns-api.ts'
export { ReturnActions } from './components/return-actions.tsx'
