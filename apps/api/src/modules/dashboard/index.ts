// Cửa duy nhất để phần ngoài module dùng module này (ADR-0019)
export { dashboardAdminRouter } from './http/dashboard-admin.routes.ts'
export { dashboardDocs } from './http/dashboard.docs.ts'
export { closeSalesDaysJob } from './jobs/daily-sales.job.ts'
