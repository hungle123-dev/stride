// Cửa duy nhất để phần ngoài module dùng module này (ADR-0019)
export { catalogAdminRouter } from './http/catalog-admin.routes.ts'
export { catalogRouter } from './http/catalog.routes.ts'
export { productRouter } from './http/product.routes.ts'
export { type ProductCard, toProductCard } from './models/product-card.ts'
export { type StockStatus, stockStatus } from './models/stock-status.ts'
// Module đơn hàng trừ và trả kho trong transaction của nó
export {
  countLowStock,
  decrementStock,
  findStocks,
  incrementStock,
  markStockChanges,
  releaseReservedStock,
} from './repositories/sku.repository.ts'
// Yêu thích và đánh giá tra sản phẩm, dựng thẻ qua catalog
export {
  countVisibleFavorites,
  findFavoriteCards,
} from './repositories/favorite-card.repository.ts'
export {
  findProductIdBySlug,
  findVisibleProductId,
} from './repositories/product-detail.repository.ts'
export { findDropForPurchase } from './services/drop.service.ts'
export { sizeText } from './models/size.ts'
export { LOW_STOCK_MAX } from './models/stock-status.ts'
export { catalogDocs } from './http/catalog.docs.ts'
