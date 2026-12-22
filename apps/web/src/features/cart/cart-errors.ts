import { ApiError } from '../../shared/api-client.ts'

/** Câu báo lỗi theo `code` (05-api mục 4.4), không theo câu chữ của server. */
export function cartErrorMessage(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Không cập nhật được giỏ hàng, hãy thử lại.'
  switch (error.code) {
    case 'INSUFFICIENT_STOCK': {
      const max = error.details[0]?.['maxQuantity']
      return typeof max === 'number' && max > 0
        ? `Size này chỉ còn đặt được ${max} sản phẩm.`
        : 'Size này vừa hết hàng.'
    }
    case 'CART_FULL':
      return 'Giỏ đã đủ 20 sản phẩm khác nhau. Hãy bỏ bớt trước khi thêm.'
    case 'ITEM_UNAVAILABLE':
      return 'Sản phẩm này đã ngừng bán.'
    default:
      return `${error.message} (${error.code}).`
  }
}
