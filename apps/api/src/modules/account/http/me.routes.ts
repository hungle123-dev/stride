import { Router } from 'express'
import { authenticate } from '../../../shared/http/authenticate.ts'
import { deleteOtherSessions, deleteSession, getSessions } from './device.controller.ts'
import {
  getMe,
  patchMe,
  postDeletion,
  postEmail,
  postEmailVerification,
  postPassword,
} from './me.controller.ts'

export const meRouter: Router = Router()

meRouter.get('/me', authenticate, getMe)
meRouter.patch('/me', authenticate, patchMe)
meRouter.post('/me/deletion', authenticate, postDeletion)
meRouter.post('/me/password', authenticate, postPassword)
meRouter.post('/me/email', authenticate, postEmail)
meRouter.post('/me/email-verification', authenticate, postEmailVerification)
meRouter.get('/me/sessions', authenticate, getSessions)
meRouter.delete('/me/sessions', authenticate, deleteOtherSessions)
meRouter.delete('/me/sessions/:id', authenticate, deleteSession)
