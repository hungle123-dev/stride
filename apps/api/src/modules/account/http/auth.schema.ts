import { z } from 'zod'
import { idParams } from '../../../shared/http/params.schema.ts'
import { isCommonPassword } from '../models/common-passwords.ts'

const email = z.string().trim().max(254).pipe(z.email('Email không hợp lệ'))

/** FR-AUTH-01: 8–72 ký tự, không nằm trong danh sách mật khẩu phổ biến (06-security mục 3). */
const newPassword = z
  .string()
  .min(8, 'Mật khẩu cần ít nhất 8 ký tự')
  .max(72, 'Mật khẩu tối đa 72 ký tự')
  .refine((password) => !isCommonPassword(password), 'Mật khẩu này quá phổ biến, dễ bị đoán')

// Họ tên đi vào email gửi cho chủ địa chỉ, có thể không phải người đăng ký: không cho kèm đường dẫn
// hay xuống dòng
const LINK_OR_CONTROL = /[\p{Cc}\p{Zl}\p{Zp}]|:\/\/|www\./iu

const fullName = z
  .string()
  .trim()
  .min(1, 'Nhập họ tên')
  .max(100)
  .refine((name) => !LINK_OR_CONTROL.test(name), 'Họ tên không được chứa đường dẫn hay xuống dòng')

/** strictObject: gửi kèm `role` hay trường lạ khác → 400 (TC-SEC-03, FR-AUTH-07). */
export const registerSchema = z.strictObject({
  email,
  password: newPassword,
  fullName,
})

export type RegisterInput = z.output<typeof registerSchema>

/**
 * Đăng nhập không kiểm độ mạnh mật khẩu, chỉ chặn chuỗi quá dài để không phải băm dữ liệu lớn.
 * Mật khẩu dài hơn 72 ký tự không thể khớp vì đăng ký đã giới hạn 72.
 */
export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1, 'Nhập mật khẩu').max(72, 'Mật khẩu tối đa 72 ký tự'),
  // FR-AUTH-16: mã 6 số hoặc mã dự phòng, chỉ tài khoản đã bật mới cần
  code: z.string().trim().min(6).max(11).optional(),
})

export type LoginInput = z.output<typeof loginSchema>

/** FR-AUTH-08: chỉ sửa được họ tên; gửi kèm email hay role → 400. */
export const updateMeSchema = z.strictObject({ fullName })

export const changePasswordSchema = z.strictObject({
  currentPassword: loginSchema.shape.password,
  newPassword,
})

export type ChangePasswordInput = z.output<typeof changePasswordSchema>

/** FR-AUTH-13: sửa địa chỉ gõ nhầm lúc đăng ký. */
export const changeEmailSchema = z.strictObject({
  email,
  currentPassword: loginSchema.shape.password,
})

export type ChangeEmailInput = z.output<typeof changeEmailSchema>

/** FR-AUTH-15. */
export const deleteAccountSchema = z.strictObject({
  currentPassword: loginSchema.shape.password,
})

export const forgotPasswordSchema = z.strictObject({ email })

const emailToken = z.string().min(1).max(100)

export const verifyEmailSchema = z.strictObject({ token: emailToken })

export const resetPasswordSchema = z.strictObject({
  token: emailToken,
  newPassword,
})

export const sessionIdParamsSchema = idParams('Mã phiên không hợp lệ')
