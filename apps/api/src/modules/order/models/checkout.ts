import { createHash } from 'node:crypto'
import { bySkuId } from './lock-order.ts'

interface Line {
  skuId: string
  quantity: number
  unitPrice: number
}

/** Phần của yêu cầu đặt hàng làm nên "cùng một đơn". */
interface PlacementRequest {
  addressId: string
  note?: string | undefined
  expectedTotal: number
  paymentMethod: string
  shippingMethod: string
  promoCode?: string | undefined
  expectedLines?: readonly Line[] | undefined
}

/** Giữ thứ tự ổn định khi giỏ được tải lại hoặc người dùng sắp xếp lại danh sách. */
export function checkoutSnapshot(lines: readonly Line[]) {
  return lines
    .toSorted(bySkuId)
    .map(({ skuId, quantity, unitPrice }) => [skuId, quantity, unitPrice])
}

/** Giỏ đang đặt còn đúng là giỏ khách đã xem; bản web cũ không gửi `expected` thì bỏ qua. */
export function isSameCart(expected: readonly Line[] | undefined, actual: readonly Line[]) {
  if (expected === undefined) return true
  return JSON.stringify(checkoutSnapshot(expected)) === JSON.stringify(checkoutSnapshot(actual))
}

/** Cả số tiền trước ưu đãi và tổng phải trả đều lưu trong cột PostgreSQL INTEGER. */
export function fitsAmountColumns({ subtotal, total }: { subtotal: number; total: number }) {
  const maxInt = 2_147_483_647
  return subtotal <= maxInt && total <= maxInt
}

/** Dấu vân tay của một lần bấm mua ở đợt mở bán (FR-DROP-03). */
export function dropRequestHash(request: {
  dropId: string
  skuId: string
  addressId: string
  shippingMethod: string
  expectedTotal: number
}): string {
  const { dropId, skuId, addressId, shippingMethod, expectedTotal } = request
  const canonical = JSON.stringify([
    'drop',
    dropId,
    skuId,
    addressId,
    shippingMethod,
    expectedTotal,
  ])
  return createHash('sha256').update(canonical).digest('hex')
}

/**
 * Dấu vân tay của nội dung yêu cầu, để ORD-03 phân biệt gửi lại cùng đơn với dùng lại key cho
 * đơn khác (FR-ORD-04). Các trường đặt theo thứ tự cố định nên thứ tự trong JSON khách gửi không
 * ảnh hưởng.
 */
export function requestHash(input: PlacementRequest): string {
  const fields: (string | number | null)[] = [
    input.addressId,
    input.note ?? null,
    input.expectedTotal,
  ]
  // Đơn COD giữ đúng chuỗi cũ, để key của đơn đặt trước PAY-01 vẫn khớp khi gửi lại
  if (input.paymentMethod === 'ONLINE') fields.push('ONLINE')
  // Giao tiêu chuẩn cũng vậy, để key của đơn đặt trước ORD-12 vẫn khớp
  if (input.shippingMethod !== 'STANDARD') fields.push(input.shippingMethod)
  const hashed = input.promoCode === undefined ? fields : [...fields, { promo: input.promoCode }]
  const canonical = JSON.stringify(
    input.expectedLines ? [...hashed, { lines: checkoutSnapshot(input.expectedLines) }] : hashed,
  )
  return createHash('sha256').update(canonical).digest('hex')
}
