import { z } from 'zod'
import { idParams } from '../../../shared/http/params.schema.ts'

const text = (max: number, message: string) => z.string().trim().min(1, message).max(max)

/** Số di động Việt Nam, bỏ khoảng trắng, dấu chấm, gạch; lưu dạng 0xxxxxxxxx. */
const phone = z
  .string()
  .transform((value) => value.replace(/[\s.-]/g, '').replace(/^\+84/, '0'))
  .pipe(z.string().regex(/^0[35789]\d{8}$/, 'Số điện thoại di động không hợp lệ'))

const fields = {
  recipientName: text(100, 'Nhập tên người nhận'),
  phone,
  province: text(100, 'Nhập tỉnh, thành phố'),
  ward: text(100, 'Nhập phường, xã'),
  street: text(200, 'Nhập số nhà, tên đường'),
}

// Cấp quận, huyện bỏ từ 1/7/2025; cột vẫn giữ cho địa chỉ cũ, không gửi thì để trống
const district = z.string().trim().max(100)

export const createAddressSchema = z.strictObject({
  ...fields,
  district: district.default(''),
  isDefault: z.boolean().optional(),
})

/**
 * `isDefault` chỉ nhận `true`: muốn đổi mặc định thì đặt địa chỉ khác làm mặc định, để
 * lúc nào cũng có đúng một địa chỉ mặc định (FR-AUTH-06).
 */
export const updateAddressSchema = z
  .strictObject({
    ...z.object(fields).partial().shape,
    district: district.optional(),
    isDefault: z.literal(true, 'Chỉ đặt được một địa chỉ làm mặc định').optional(),
  })
  .refine((input) => Object.keys(input).length > 0, 'Không có gì để sửa')
  // Đổi phường mà không nói quận thì quận cũ không còn đúng
  .transform((input) =>
    input.ward !== undefined && input.district === undefined ? { ...input, district: '' } : input,
  )

export const addressIdParamsSchema = idParams('Mã địa chỉ không hợp lệ')

export type CreateAddressInput = z.output<typeof createAddressSchema>
export type UpdateAddressInput = z.output<typeof updateAddressSchema>
