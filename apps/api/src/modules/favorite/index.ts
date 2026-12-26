// Cửa duy nhất để phần ngoài module dùng module này (ADR-0019)
export { favoriteRouter } from './http/favorite.routes.ts'
export { purgeStockAlertsJob, queueStockAlertsJob } from './jobs/stock-alert.job.ts'
export { getStockAlertMail, type StockAlertMail } from './services/stock-alert.service.ts'
export { favoriteDocs } from './http/favorite.docs.ts'
