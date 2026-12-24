import { AppError } from '../../../shared/infra/app-error.ts'
import type { PlaceOrderInput } from '../http/order.schema.ts'
import { bySkuId } from '../models/lock-order.ts'

type Line = NonNullable<PlaceOrderInput['expectedLines']>[number]

/** Giữ thứ tự ổn định khi giỏ được tải lại hoặc người dùng sắp xếp lại danh sách. */
export function checkoutSnapshot(lines: readonly Line[]) {
  return lines
    .toSorted(bySkuId)
    .map(({ skuId, quantity, unitPrice }) => [skuId, quantity, unitPrice])
}

export function assertSameCart(
  expected: PlaceOrderInput['expectedLines'],
  actual: readonly Line[],
) {
  if (!expected) return
  if (JSON.stringify(checkoutSnapshot(expected)) !== JSON.stringify(checkoutSnapshot(actual))) {
    throw new AppError('VERSION_CONFLICT', {
      detail: 'Giỏ hàng đã thay đổi. Hãy kiểm tra lại sản phẩm, size và số lượng.',
    })
  }
}

/** Cả số tiền trước ưu đãi và tổng phải trả đều lưu trong cột PostgreSQL INTEGER. */
export function assertOrderAmounts({ subtotal, total }: { subtotal: number; total: number }) {
  const maxInt = 2_147_483_647
  if (subtotal > maxInt || total > maxInt) throw new AppError('ORDER_TOTAL_LIMIT')
}
