import { MAX_CART_LINES } from '@/features/cart/api/cart-api.ts'
import { messageFor } from '@/utils/message-for.ts'

export const cartFullMessage = `Giỏ đã đủ ${MAX_CART_LINES} sản phẩm khác nhau. Hãy bỏ bớt trước khi thêm.`

/** Câu báo khi sửa giỏ bị từ chối (05-api mục 4.4). */
export function cartErrorMessage(error: unknown): string {
  return messageFor(
    error,
    {
      INSUFFICIENT_STOCK: (e) => {
        const max = e.details[0]?.['maxQuantity']
        return typeof max === 'number' && max > 0
          ? `Size này chỉ còn đặt được ${max} sản phẩm.`
          : 'Size này vừa hết hàng.'
      },
      CART_FULL: cartFullMessage,
      ITEM_UNAVAILABLE: 'Sản phẩm này đã ngừng bán.',
      DROP_ONLY: 'Sản phẩm này chỉ bán theo đợt mở bán.',
    },
    'Không cập nhật được giỏ hàng. Hãy thử lại.',
  )
}
