import { Router } from 'express'
import { postLogin, postRegister } from '../controllers/auth.controller.ts'

export const authRouter: Router = Router()

authRouter.post('/auth/register', postRegister)
authRouter.post('/auth/login', postLogin)
