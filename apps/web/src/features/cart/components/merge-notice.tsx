import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/actions/button.tsx'
import { cartKeys } from '@/features/cart/api/cart-keys.ts'

/** Báo giỏ tạm không gộp được đủ (FR-CART-06), ở giỏ và trang thanh toán tới khi khách đóng. */
export function MergeNotice() {
  const client = useQueryClient()
  const { data } = useQuery<boolean>({ queryKey: cartKeys.mergeNotice, queryFn: skipToken })
  if (!data) return null
  return (
    <div className="rounded-lg bg-neutral-100 px-6 py-4 text-sm font-medium">
      <p role="status">
        Đã gộp giỏ tạm vào giỏ của bạn. Một số sản phẩm chưa vào được vì giỏ đã đủ 20 loại hoặc sản
        phẩm không còn bán.
      </p>
      <Button variant="link" onClick={() => client.setQueryData(cartKeys.mergeNotice, false)}>
        Đóng thông báo
      </Button>
    </div>
  )
}
