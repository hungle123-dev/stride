import { Router } from 'express'
import { postRegister } from '../controllers/auth.controller.ts'

export const authRouter: Router = Router()

authRouter.post('/auth/register', postRegister)
