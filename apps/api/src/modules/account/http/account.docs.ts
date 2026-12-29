import type { RouteDocs } from '../../../shared/http/openapi.ts'
import {
  addressIdParamsSchema,
  createAddressSchema,
  updateAddressSchema,
} from './address.schema.ts'
import {
  changeEmailSchema,
  changePasswordSchema,
  deleteAccountSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  sessionIdParamsSchema,
  updateMeSchema,
  verifyEmailSchema,
} from './auth.schema.ts'
import {
  confirmTwoFactorSchema,
  removeTwoFactorSchema,
  setupTwoFactorSchema,
} from './two-factor.schema.ts'
import {
  adminUserListQuerySchema,
  adminUserPatchSchema,
  userIdParamsSchema,
} from './user-admin.schema.ts'

export const accountDocs: RouteDocs = {
  'get /me/addresses': {},
  'post /me/addresses': { body: createAddressSchema },
  'patch /me/addresses/:id': { params: addressIdParamsSchema, body: updateAddressSchema },
  'delete /me/addresses/:id': { params: addressIdParamsSchema },
  'post /auth/register': { body: registerSchema },
  'post /auth/login': { body: loginSchema },
  'post /auth/forgot-password': { body: forgotPasswordSchema },
  'post /auth/reset-password': { body: resetPasswordSchema },
  'post /auth/verify-email': { body: verifyEmailSchema },
  'post /auth/refresh': {},
  'post /auth/logout': {},
  'get /me': {},
  'patch /me': { body: updateMeSchema },
  'post /me/password': { body: changePasswordSchema },
  'post /me/email': { body: changeEmailSchema },
  'post /me/deletion': { body: deleteAccountSchema },
  'post /me/email-verification': {},
  'get /me/two-factor': {},
  'post /me/two-factor': { body: setupTwoFactorSchema },
  'post /me/two-factor/confirmation': { body: confirmTwoFactorSchema },
  'post /me/two-factor/removal': { body: removeTwoFactorSchema },
  'get /me/sessions': {},
  'delete /me/sessions': {},
  'delete /me/sessions/:id': { params: sessionIdParamsSchema },
  'get /admin/users': { query: adminUserListQuerySchema },
  'patch /admin/users/:id': { params: userIdParamsSchema, body: adminUserPatchSchema },
}
