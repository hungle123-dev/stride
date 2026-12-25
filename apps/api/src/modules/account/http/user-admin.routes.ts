import { Router } from 'express'
import { requirePermission } from '../../../shared/http/authenticate.ts'
import { getAdminUsers, patchAdminUser } from './user-admin.controller.ts'

const manageUsers = requirePermission('user:manage')

/** Route quản trị tài khoản (05-api mục 4.7). */
export const userAdminRouter: Router = Router()

userAdminRouter.get('/admin/users', manageUsers, getAdminUsers)
userAdminRouter.patch('/admin/users/:id', manageUsers, patchAdminUser)
