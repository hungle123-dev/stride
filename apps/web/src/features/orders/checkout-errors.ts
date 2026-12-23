import type { ApiError } from '../../shared/api-client.ts'
import { formatVnd } from '../../shared/format-vnd.ts'
import { messageFor } from '../../shared/message-for.ts'
import type { CartLine } from '../cart/index.ts'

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
 * Câu báo khi đặt hàng bị từ chối (05-api mục 4.5). `lines` là giỏ lúc bấm đặt, để gọi đúng tên
 * các dòng thiếu hàng.
 */
export function checkoutErrorMessage(error: unknown, lines: readonly CartLine[]): string {
  return messageFor(
    error,
    {
      PRICE_CHANGED: (e) => {
        const total = e.details[0]?.['total']
        const amount = typeof total === 'number' ? ` Tổng mới là ${formatVnd(total)}.` : ''
        return `Giá đã thay đổi.${amount} Hãy kiểm tra lại rồi bấm "Đặt hàng" để xác nhận.`
      },
      OUT_OF_STOCK: (e) => `Không đủ hàng: ${shortLines(e, lines)}. Hãy sửa giỏ hàng rồi đặt lại.`,
      ITEM_UNAVAILABLE: 'Giỏ có sản phẩm vừa ngừng bán. Hãy bỏ khỏi giỏ rồi đặt lại.',
      CART_EMPTY: 'Giỏ hàng đang trống.',
      NOT_FOUND: 'Không tìm thấy địa chỉ đã chọn. Hãy chọn địa chỉ khác.',
      IDEMPOTENCY_KEY_REUSED:
        'Đơn của bạn có thể đã được tạo. Hãy xem "Đơn của tôi" trước khi đặt lại.',
    },
    'Không đặt được hàng. Hãy thử lại.',
  )
}
