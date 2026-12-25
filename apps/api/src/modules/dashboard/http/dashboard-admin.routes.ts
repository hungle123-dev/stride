import { Router } from 'express'
import { requirePermission } from '../../../shared/http/authenticate.ts'
import { getDashboard } from './dashboard.controller.ts'

const viewReports = requirePermission('report:view')

/** Tổng quan của trang quản trị (ADM-08); quyền đã chặn ở routes.ts. */
export const dashboardAdminRouter: Router = Router()

dashboardAdminRouter.get('/admin/dashboard', viewReports, getDashboard)
