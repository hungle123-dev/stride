import { Router } from 'express'
import { requirePermission } from '../../../shared/http/authenticate.ts'
import { getDashboard } from './dashboard.controller.ts'
import { getOrderExport, getRevenueExport } from './export.controller.ts'

const viewReports = requirePermission('report:view')

/** Tổng quan của trang quản trị (ADM-08); quyền đã chặn ở routes.ts. */
export const dashboardAdminRouter: Router = Router()

dashboardAdminRouter.get('/admin/dashboard', viewReports, getDashboard)
dashboardAdminRouter.get('/admin/exports/orders.csv', viewReports, getOrderExport)
dashboardAdminRouter.get('/admin/exports/revenue.csv', viewReports, getRevenueExport)
