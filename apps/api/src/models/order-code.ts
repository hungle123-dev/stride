/**
 * 32 ký tự, bỏ 0/O và 1/I vì dễ đọc nhầm khi khách đọc mã qua điện thoại (FR-ORD-06).
 * Đúng 32 ký tự nên `byte % 32` chia đều, không lệch về ký tự nào.
 */
export const ORDER_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
export const ORDER_CODE_RANDOM_LENGTH = 6

/** Giờ Việt Nam (UTC+7, không đổi giờ theo mùa): đơn đặt 23:30 ngày 22 mang ngày 22. */
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000

/**
 * Mã đơn `STR-YYMMDD-XXXXXX`. `randomBytes` truyền từ ngoài vào để hàm thuần và test được;
 * 32^6 ≈ 1 tỉ mã mỗi ngày, trùng thì nơi gọi sinh lại.
 */
export function orderCode(now: Date, randomBytes: Uint8Array): string {
  if (randomBytes.length < ORDER_CODE_RANDOM_LENGTH) {
    throw new RangeError(`Cần ít nhất ${ORDER_CODE_RANDOM_LENGTH} byte ngẫu nhiên`)
  }
  const local = new Date(now.getTime() + VIETNAM_OFFSET_MS)
  const date = [local.getUTCFullYear() % 100, local.getUTCMonth() + 1, local.getUTCDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('')
  const random = Array.from(randomBytes.subarray(0, ORDER_CODE_RANDOM_LENGTH), (byte) =>
    ORDER_CODE_ALPHABET.charAt(byte % ORDER_CODE_ALPHABET.length),
  ).join('')
  return `STR-${date}-${random}`
}
