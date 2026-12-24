import { Router } from 'express'
import { getDashboard } from './dashboard.controller.ts'

/** Tổng quan của trang quản trị (ADM-08); quyền đã chặn ở routes.ts. */
export const dashboardAdminRouter: Router = Router()

dashboardAdminRouter.get('/admin/dashboard', getDashboard)
