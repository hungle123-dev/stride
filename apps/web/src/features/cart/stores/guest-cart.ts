import { useSyncExternalStore } from 'react'
import { MAX_CART_LINES, MAX_LINE_QUANTITY } from '@/features/cart/api/cart-api.ts'
import { readStored, writeStored } from '@/utils/safe-storage.ts'

/** Một dòng của giỏ tạm: chỉ SKU và số lượng, giá và tồn kho do server tính lúc gộp (FR-CART-06). */
export interface GuestLine {
  skuId: string
  quantity: number
}

// Giỏ tạm của khách chưa đăng nhập, giữ qua lần tải lại (US-12). Đổi dạng dữ liệu thì đổi khoá.
const STORAGE_KEY = 'stride.guest-cart.v1'
/** Mã của lần gộp đang chờ; giỏ tạm đổi nội dung thì là lần gộp khác (`merge-guest-cart.ts`). */
export const MERGE_ID_KEY = 'stride.guest-cart.merge-id'
const listeners = new Set<() => void>()
let cached: { raw: string | null; lines: GuestLine[] } = { raw: null, lines: [] }

/** Dữ liệu hỏng (sửa tay, bản cũ) thì coi như giỏ trống, không làm vỡ trang. */
export function readGuestCart(): GuestLine[] {
  const raw = readStored(STORAGE_KEY)
  // useSyncExternalStore cần cùng một mảng khi dữ liệu không đổi
  if (raw === cached.raw) return cached.lines
  let lines: GuestLine[] = []
  try {
    const parsed: unknown = raw === null ? [] : JSON.parse(raw)
    if (Array.isArray(parsed)) lines = parsed.filter(isLine).slice(0, MAX_CART_LINES)
  } catch {
    lines = []
  }
  cached = { raw, lines }
  return lines
}

export type GuestAddResult = 'ADDED' | 'LINE_LIMIT' | 'CART_FULL'

/** Thêm một đôi, cùng giới hạn với giỏ server (BR-10); tồn kho được kiểm lúc gộp. */
export function addToGuestCart(skuId: string): GuestAddResult {
  const lines = readGuestCart()
  const line = lines.find((item) => item.skuId === skuId)
  if (line !== undefined && line.quantity >= MAX_LINE_QUANTITY) return 'LINE_LIMIT'
  if (line === undefined && lines.length >= MAX_CART_LINES) return 'CART_FULL'
  write(
    line === undefined
      ? [...lines, { skuId, quantity: 1 }]
      : lines.map((item) => (item === line ? { skuId, quantity: item.quantity + 1 } : item)),
  )
  return 'ADDED'
}

/** Đặt lại số lượng một dòng; 0 là bỏ dòng. */
export function setGuestQuantity(skuId: string, quantity: number): void {
  write(
    readGuestCart().flatMap((line) => {
      if (line.skuId !== skuId) return [line]
      return quantity > 0 ? [{ skuId, quantity }] : []
    }),
  )
}

export function clearGuestCart(): void {
  write([])
}

export function useGuestLines(): GuestLine[] {
  return useSyncExternalStore(subscribe, readGuestCart)
}

/** Tổng số món trong giỏ tạm, cho biểu tượng giỏ trên header. */
export function useGuestItemCount(): number {
  const lines = useGuestLines()
  return lines.reduce((sum, line) => sum + line.quantity, 0)
}

function isLine(value: unknown): value is GuestLine {
  if (typeof value !== 'object' || value === null) return false
  const { skuId, quantity } = value as Record<string, unknown>
  // BR-10: số lượng ngoài 1–5 làm server từ chối cả lần gộp
  const count = Number.isInteger(quantity) ? (quantity as number) : 0
  return typeof skuId === 'string' && count >= 1 && count <= MAX_LINE_QUANTITY
}

function write(lines: GuestLine[]): void {
  writeStored(MERGE_ID_KEY, null)
  writeStored(STORAGE_KEY, lines.length === 0 ? null : JSON.stringify(lines))
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  // Tab khác thêm vào giỏ tạm thì tab này cũng thấy
  window.addEventListener('storage', listener)
  return () => {
    listeners.delete(listener)
    window.removeEventListener('storage', listener)
  }
}
