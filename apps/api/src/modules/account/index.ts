// Cửa duy nhất để phần ngoài module dùng module này (ADR-0019)
export { addressRouter } from './http/address.routes.ts'
export { authRouter } from './http/auth.routes.ts'
export { meRouter } from './http/me.routes.ts'
export { userAdminRouter } from './http/user-admin.routes.ts'
export { requireStaff } from './http/require-staff.ts'
export { purgeAuthDataJob } from './jobs/purge.job.ts'
export { type EmailLink, prepareEmailLink } from './services/email-link.service.ts'
export { type AddressRow, findOwnedAddress } from './services/address.service.ts'
