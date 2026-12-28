import type { QueryClient } from '@tanstack/react-query'
import { clearGuestCart, MERGE_ID_KEY, type GuestLine } from '@/features/cart/stores/guest-cart.ts'
import { ApiError } from '@/lib/api-client.ts'
import { readStored, writeStored } from '@/utils/safe-storage.ts'
import { mergeCart, type Cart } from './cart-api.ts'
import { cartKeys } from './cart-keys.ts'

/**
 * Gộp giỏ tạm vào giỏ server (FR-CART-06). `mergeId` giữ tới khi giỏ tạm đổi, nên gửi lại sau
 * khi mất phản hồi không cộng hai lần. Server từ chối hẳn giỏ tạm thì bỏ nó và trả null, để
 * giỏ vẫn tải được; lỗi khác thì giữ lại cho lần sau.
 */
export async function mergeGuestCart(
  client: QueryClient,
  guest: GuestLine[],
): Promise<Cart | null> {
  const mergeId = readStored(MERGE_ID_KEY) ?? crypto.randomUUID()
  writeStored(MERGE_ID_KEY, mergeId)
  try {
    const merged = await mergeCart(guest, mergeId)
    clearGuestCart()
    if (merged.adjustments?.length) {
      // Giữ riêng khỏi giỏ: lần tải lại giỏ kế tiếp không còn `adjustments`
      client.setQueryDefaults(cartKeys.mergeNotice, { gcTime: Infinity })
      client.setQueryData(cartKeys.mergeNotice, true)
    }
    return merged
  } catch (error) {
    if (!(error instanceof ApiError && (error.status === 400 || error.status === 422))) throw error
    clearGuestCart()
    return null
  }
}
