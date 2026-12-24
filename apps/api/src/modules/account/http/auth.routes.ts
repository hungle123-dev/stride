import { Router } from 'express'
import { requireSameOrigin } from '../../../shared/http/require-same-origin.ts'
import {
  postForgotPassword,
  postLogin,
  postLogout,
  postRefresh,
  postRegister,
  postResetPassword,
} from './auth.controller.ts'

export const authRouter: Router = Router()

authRouter.post('/auth/register', postRegister)
authRouter.post('/auth/login', postLogin)
authRouter.post('/auth/forgot-password', postForgotPassword)
authRouter.post('/auth/reset-password', postResetPassword)
// Hai endpoint xác thực bằng cookie nên phải chống CSRF (06-security mục 3)
authRouter.post('/auth/refresh', requireSameOrigin, postRefresh)
authRouter.post('/auth/logout', requireSameOrigin, postLogout)
