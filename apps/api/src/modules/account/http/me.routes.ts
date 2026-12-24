import { Router } from 'express'
import { authenticate } from '../../../shared/http/authenticate.ts'
import { postPassword } from './auth.controller.ts'
import { getMe, patchMe } from './me.controller.ts'

export const meRouter: Router = Router()

meRouter.get('/me', authenticate, getMe)
meRouter.patch('/me', authenticate, patchMe)
meRouter.post('/me/password', authenticate, postPassword)
