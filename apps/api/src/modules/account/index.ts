// Cửa duy nhất để phần ngoài module dùng module này (ADR-0019)
export { addressRouter } from './http/address.routes.ts'
export { authRouter } from './http/auth.routes.ts'
export { meRouter } from './http/me.routes.ts'
export { userAdminRouter } from './http/user-admin.routes.ts'
export { requireStaff, requireStaffTwoFactor } from './http/require-staff.ts'
export { purgeAuthDataJob } from './jobs/purge.job.ts'
export { prepareEmailLink } from './services/email-link.service.ts'
export { findMailRecipient } from './services/user.service.ts'
// Module đơn hàng đọc địa chỉ nhận trong transaction đặt hàng
export { type AddressRow, findOwnedAddress } from './repositories/address.repository.ts'
export { accountDocs } from './http/account.docs.ts'
