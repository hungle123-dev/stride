import { Router } from 'express'
import { postLogin, postLogout, postRefresh, postRegister } from '../controllers/auth.controller.ts'
import { requireSameOrigin } from '../middlewares/require-same-origin.ts'

export const authRouter: Router = Router()

authRouter.post('/auth/register', postRegister)
authRouter.post('/auth/login', postLogin)
// Hai endpoint xác thực bằng cookie nên phải chống CSRF (06-security mục 3)
authRouter.post('/auth/refresh', requireSameOrigin, postRefresh)
authRouter.post('/auth/logout', requireSameOrigin, postLogout)
