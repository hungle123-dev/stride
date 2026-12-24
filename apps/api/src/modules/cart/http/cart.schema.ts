import { z } from 'zod'
import { MAX_CART_LINES } from '../models/cart.ts'

export const cartSkuParamsSchema = z.strictObject({ skuId: z.uuid('Mã SKU không hợp lệ') })

/** Chỉ kiểm kiểu ở đây; khoảng 1–5 là luật nghiệp vụ, service trả INVALID_QUANTITY (FR-CART-02). */
export const setCartItemSchema = z.strictObject({
  quantity: z.number('Số lượng phải là số').int('Số lượng phải là số nguyên'),
})

/** Giỏ tạm cũng tối đa 20 dòng, mỗi SKU một dòng; khoảng 1–5 do service kiểm như ở trên. */
const guestItemsSchema = z
  .array(
    z.strictObject({
      skuId: z.uuid('Mã SKU không hợp lệ'),
      quantity: z.number('Số lượng phải là số').int('Số lượng phải là số nguyên'),
    }),
  )
  .max(MAX_CART_LINES, `Giỏ tạm có tối đa ${MAX_CART_LINES} sản phẩm`)
  .refine((items) => new Set(items.map((item) => item.skuId)).size === items.length, {
    error: 'Mỗi SKU chỉ một dòng',
  })

export const previewCartSchema = z.strictObject({ items: guestItemsSchema })

export const mergeCartSchema = z.strictObject({
  /** Giống nhau giữa các lần gửi lại một lần gộp; không bắt buộc, cho bản web cũ còn mở */
  mergeId: z.uuid('mergeId không hợp lệ').optional(),
  items: guestItemsSchema,
})
