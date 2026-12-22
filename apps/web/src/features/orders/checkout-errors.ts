import { formatVnd } from '../../shared/format-vnd.ts'
import type { CartLine } from '../cart/index.ts'
import { ApiError } from '../../shared/api-client.ts'

function shortLines(error: ApiError, lines: readonly CartLine[]): string {
  return error.details
    .map((detail) => {
      const line = lines.find((l) => l.skuId === detail['skuId'])
      const name = line === undefined ? 'Một sản phẩm' : `${line.productName} size ${line.size}`
      return `${name} chỉ còn ${String(detail['available'] ?? 0)}`
    })
    .join('; ')
}

/**
 * Câu báo lỗi khi đặt hàng, theo `code` (05-api mục 4.5). `lines` là giỏ lúc bấm đặt, để gọi
 * đúng tên các dòng thiếu hàng.
 */
export function checkoutErrorMessage(error: unknown, lines: readonly CartLine[]): string {
  if (!(error instanceof ApiError)) return 'Không đặt được hàng. Hãy thử lại.'
  switch (error.code) {
    case 'PRICE_CHANGED': {
      const total = error.details[0]?.['total']
      const amount = typeof total === 'number' ? ` Tổng mới là ${formatVnd(total)}.` : ''
      return `Giá đã thay đổi.${amount} Hãy kiểm tra lại rồi bấm "Đặt hàng" để xác nhận.`
    }
    case 'OUT_OF_STOCK':
      return `Không đủ hàng: ${shortLines(error, lines)}. Hãy sửa giỏ hàng rồi đặt lại.`
    case 'ITEM_UNAVAILABLE':
      return 'Giỏ có sản phẩm vừa ngừng bán. Hãy bỏ khỏi giỏ rồi đặt lại.'
    case 'CART_EMPTY':
      return 'Giỏ hàng đang trống.'
    case 'NOT_FOUND':
      return 'Không tìm thấy địa chỉ đã chọn. Hãy chọn địa chỉ khác.'
    case 'IDEMPOTENCY_KEY_REUSED':
      return 'Đơn của bạn có thể đã được tạo. Hãy xem "Đơn của tôi" trước khi đặt lại.'
    default:
      return `${error.message} (${error.code}).`
  }
}
