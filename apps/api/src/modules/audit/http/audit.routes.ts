import { Router } from 'express'
import { requirePermission } from '../../../shared/http/authenticate.ts'
import { getAuditLogs } from './audit.controller.ts'

/** Route nhật ký thao tác (05-api mục 4.6); chỉ đọc, không có đường sửa hay xoá. */
export const auditAdminRouter: Router = Router()

auditAdminRouter.get('/admin/audit-logs', requirePermission('audit:view'), getAuditLogs)
