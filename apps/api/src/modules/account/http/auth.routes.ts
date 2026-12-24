import { Router } from 'express'
import { requireSameOrigin } from '../../../shared/http/require-same-origin.ts'
import { postLogin, postLogout, postRefresh, postRegister } from './auth.controller.ts'

export const authRouter: Router = Router()

authRouter.post('/auth/register', postRegister)
authRouter.post('/auth/login', postLogin)
// Hai endpoint xác thực bằng cookie nên phải chống CSRF (06-security mục 3)
authRouter.post('/auth/refresh', requireSameOrigin, postRefresh)
authRouter.post('/auth/logout', requireSameOrigin, postLogout)
