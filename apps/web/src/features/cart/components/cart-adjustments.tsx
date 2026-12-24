import type { Cart } from '@/features/cart/api/cart-api.ts'

/** Sau khi đăng nhập, giỏ tạm có dòng không vào đủ (FR-CART-06): nói cho khách biết giỏ đã đổi. */
export function CartAdjustments({ cart }: { cart: Cart }) {
  if (!cart.adjustments?.length) return null
  return (
    <p role="status" className="rounded-lg bg-neutral-100 px-6 py-4 text-sm font-medium">
      Đã gộp giỏ tạm vào giỏ của bạn. Một số sản phẩm không thêm được đủ số lượng vì hết hàng, ngừng
      bán hoặc vượt giới hạn của giỏ.
    </p>
  )
}
