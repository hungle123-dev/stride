// Cửa duy nhất để phần ngoài module dùng module này (ADR-0019)
export { catalogAdminRouter } from './http/catalog-admin.routes.ts'
export { catalogRouter } from './http/catalog.routes.ts'
export { productRouter } from './http/product.routes.ts'
export { type ProductCard, toProductCard } from './models/product-card.ts'
export { type StockStatus, stockStatus } from './models/stock-status.ts'
export { decrementStock, findStocks, incrementStock } from './services/inventory.service.ts'
export {
  countVisibleFavorites,
  findFavoriteCards,
  findProductIdBySlug,
  findVisibleProductId,
} from './services/product.service.ts'
export { findDropForPurchase } from './services/drop.service.ts'
export { countLowStock } from './services/inventory.service.ts'
export { sizeText } from './models/size.ts'
export { LOW_STOCK_MAX } from './models/stock-status.ts'
export { catalogDocs } from './http/catalog.docs.ts'
