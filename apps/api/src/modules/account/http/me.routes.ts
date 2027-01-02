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
import { requireStaff } from './require-staff.ts'
import {
  getTwoFactor,
  postTwoFactor,
  postTwoFactorConfirmation,
  postTwoFactorRemoval,
} from './two-factor.controller.ts'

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
// FR-AUTH-16: chỉ nhân viên cài được. Tắt thì không đòi là nhân viên, để người vừa bị hạ quyền vẫn
// tắt được; service chặn nhân viên khi luật bắt buộc đang bật (FR-AUTH-17)
meRouter.get('/me/two-factor', authenticate, getTwoFactor)
meRouter.post('/me/two-factor', authenticate, requireStaff, postTwoFactor)
meRouter.post('/me/two-factor/confirmation', authenticate, requireStaff, postTwoFactorConfirmation)
meRouter.post('/me/two-factor/removal', authenticate, postTwoFactorRemoval)
