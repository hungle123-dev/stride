import { createHmac, timingSafeEqual } from 'node:crypto'

// RFC 6238 với các giá trị mọi app xác thực mặc định hiểu: HMAC-SHA1, 30 giây, 6 chữ số
const STEP_MS = 30_000
const DIGITS = 6
/** Lệch một bước về mỗi phía: đồng hồ điện thoại không khớp hẳn, và gõ mã mất vài giây. */
const DRIFT_STEPS = [0, -1, 1]
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'

export function base32(bytes: Uint8Array): string {
  const bits = [...bytes].map((byte) => byte.toString(2).padStart(8, '0')).join('')
  const groups = bits.match(/.{1,5}/g) ?? []
  return groups.map((group) => BASE32.charAt(Number.parseInt(group.padEnd(5, '0'), 2))).join('')
}

export function totpAt(secret: Uint8Array, step: number): string {
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(step))
  const mac = createHmac('sha1', secret).update(counter).digest()
  // Cắt động (RFC 4226 mục 5.3): 4 bit cuối chọn vị trí lấy 31 bit
  const offset = mac.readUInt8(mac.length - 1) & 0x0f
  const value = mac.readUInt32BE(offset) & 0x7fff_ffff
  return String(value % 10 ** DIGITS).padStart(DIGITS, '0')
}

/** Bước thời gian mà mã khớp, hoặc null. Người gọi nhớ bước đã dùng để mã không dùng lại được. */
export function matchingStep(secret: Uint8Array, code: string, now: Date): number | null {
  const current = Math.floor(now.getTime() / STEP_MS)
  const given = Buffer.from(code)
  const match = DRIFT_STEPS.map((drift) => current + drift).find((step) => {
    const expected = Buffer.from(totpAt(secret, step))
    return expected.length === given.length && timingSafeEqual(expected, given)
  })
  return match ?? null
}

/** Đường dẫn app xác thực mở được để thêm tài khoản. */
export function otpauthUrl(email: string, secret: string): string {
  const label = encodeURIComponent(`Stride:${email}`)
  return `otpauth://totp/${label}?secret=${secret}&issuer=Stride`
}
