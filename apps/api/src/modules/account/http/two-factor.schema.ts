import { z } from 'zod'
import { loginSchema } from './auth.schema.ts'

const currentPassword = loginSchema.shape.password
const code = z.string().trim().min(6, 'Nhập mã 6 số').max(11)

export const setupTwoFactorSchema = z.strictObject({ currentPassword })
export const confirmTwoFactorSchema = z.strictObject({ code })
export const removeTwoFactorSchema = z.strictObject({ currentPassword, code })
