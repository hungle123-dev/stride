import { z } from 'zod'

export const cartSkuParamsSchema = z.strictObject({ skuId: z.uuid('Mã SKU không hợp lệ') })

/** Chỉ kiểm kiểu ở đây; khoảng 1–5 là luật nghiệp vụ, service trả INVALID_QUANTITY (FR-CART-02). */
export const setCartItemSchema = z.strictObject({
  quantity: z.number('Số lượng phải là số').int('Số lượng phải là số nguyên'),
})
