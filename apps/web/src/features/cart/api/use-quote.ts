import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useSession } from '@/features/auth/index.ts'
import { ApiError } from '@/lib/api-client.ts'
import { fetchQuote, type Cart, type Quote, type ShippingMethod } from './cart-api.ts'
import { cartKeys } from './cart-keys.ts'

// Mã nhập ở giỏ phải còn khi sang trang thanh toán
function savedCode(key: string) {
  try {
    return sessionStorage.getItem(key) ?? ''
  } catch {
    return ''
  }
}

const REJECTIONS: Record<string, string> = {
  NOT_FOUND: 'Mã không tồn tại hoặc đã ngừng áp dụng.',
  EXPIRED: 'Mã đã hết hạn.',
  USED_UP: 'Mã đã hết lượt dùng.',
  USER_LIMIT: 'Bạn đã dùng hết lượt của mã này.',
}

type QuoteResult = Quote & { rejected: string | null }

/** Mã bị từ chối thì vẫn báo giá không mã, để tổng tiền luôn đúng với cách giao đang chọn. */
async function load(
  method: ShippingMethod,
  code: string,
  signal: AbortSignal,
): Promise<QuoteResult> {
  try {
    return { ...(await fetchQuote(method, code, signal)), rejected: null }
  } catch (error) {
    if (!(error instanceof ApiError && error.code === 'PROMO_CODE_INVALID')) throw error
    const reason = String(error.details[0]?.['reason'])
    const rejected = REJECTIONS[reason] ?? 'Mã không dùng được.'
    return { ...(await fetchQuote(method, '', signal)), rejected }
  }
}

/** Tổng tiền do API tính theo cách giao và mã ưu đãi (FR-ORD-12, 13). */
export function useQuote(cart: Cart | undefined, method: ShippingMethod = 'STANDARD') {
  const { user } = useSession()
  const key = 'stride.promo-code:' + (user?.id ?? 'guest')
  const [draft, setDraft] = useState<{ key: string; value: string }>()
  const code = draft?.key === key ? draft.value : savedCode(key)
  // Báo giá là của giỏ trên server: giỏ tạm đã có tổng từ lúc xem trước
  const enabled = user !== null && cart?.canCheckout === true
  const quote = useQuery({
    queryKey: [
      ...cartKeys.all,
      'quote',
      method,
      code,
      cart?.items.map(({ skuId, quantity, unitPrice }) => [skuId, quantity, unitPrice]),
    ],
    queryFn: ({ signal }) => load(method, code, signal),
    enabled,
    placeholderData: keepPreviousData,
  })
  const applyCode = (value: string) => {
    setDraft({ key, value })
    try {
      if (value) sessionStorage.setItem(key, value)
      else sessionStorage.removeItem(key)
    } catch {
      // Vẫn dùng được mã trên trang hiện tại khi trình duyệt chặn lưu trữ.
    }
  }
  // Giỏ vừa thành không đặt được thì báo giá giữ lại là của giỏ cũ: bỏ, hiện số của giỏ
  return { ...quote, data: enabled ? quote.data : undefined, code, applyCode }
}
