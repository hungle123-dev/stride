import type { QueryClient } from '@tanstack/react-query'
import { clearGuestCart, type GuestLine } from '@/features/cart/stores/guest-cart.ts'
import { ApiError } from '@/lib/api-client.ts'
import { mergeCart, type Cart } from './cart-api.ts'
import { cartKeys } from './cart-keys.ts'

/**
 * Gộp giỏ tạm vào giỏ server (FR-CART-06). Server từ chối hẳn giỏ tạm thì bỏ nó và trả null, để
 * giỏ vẫn tải được; lỗi khác thì giữ lại cho lần sau.
 */
export async function mergeGuestCart(
  client: QueryClient,
  guest: GuestLine[],
): Promise<Cart | null> {
  try {
    const merged = await mergeCart(guest)
    clearGuestCart()
    if (merged.skipped?.length) {
      // Giữ riêng khỏi giỏ: lần tải lại giỏ kế tiếp không còn `skipped`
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
