// Phần của catalog/ mà tính năng khác được dùng (ADR-0009). Import từ ngoài chỉ qua file này.
export { productDetailPath, productListPath } from './catalog-links.ts'
export type { ProductDetail, StockStatus } from './products-api.ts'
