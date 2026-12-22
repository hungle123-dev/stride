import { Router } from 'express'
import { getMe } from '../controllers/me.controller.ts'
import { authenticate } from '../middlewares/authenticate.ts'

export const meRouter: Router = Router()

meRouter.get('/me', authenticate, getMe)
