import { ButtonLink } from '../../shared/ui/button-link.tsx'
import { Button } from '../../shared/ui/button.tsx'
import { ErrorMessage } from '../../shared/ui/error-message.tsx'
import { LoadingMessage } from '../../shared/ui/loading-message.tsx'
import { productListPath } from '../catalog/index.ts'
import type { Cart } from './cart-api.ts'
import { CartLineRow } from './cart-line-row.tsx'
import { OrderTotals } from './order-totals.tsx'
import { useCart, useCartMutations } from './use-cart.ts'

/** Trang giỏ hàng (WEB-09): `/gio-hang`. */
export function CartPage() {
  const cart = useCart()

  if (cart.isPending) return <LoadingMessage what="giỏ hàng" />
  if (cart.isError) return <ErrorMessage what="giỏ hàng" error={cart.error} />
  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <title>Giỏ hàng | Stride</title>
      <h1 className="text-2xl font-bold">Giỏ hàng</h1>
      {(cart.data.adjustments?.length ?? 0) > 0 && (
        <p role="status" className="bg-amber-50 p-4 text-sm">
          Đã gộp giỏ tạm vào giỏ của bạn. Một số sản phẩm không thêm được đủ số lượng vì hết hàng,
          ngừng bán hoặc vượt giới hạn của giỏ.
        </p>
      )}
      {cart.data.items.length === 0 ? <EmptyCart /> : <CartBody cart={cart.data} />}
    </section>
  )
}

function EmptyCart() {
  return (
    <div className="space-y-4">
      <p>Giỏ hàng của bạn đang trống.</p>
      <ButtonLink to={productListPath()} className="inline-block">
        Tiếp tục mua sắm
      </ButtonLink>
    </div>
  )
}

function CartBody({ cart }: { cart: Cart }) {
  const { clear } = useCartMutations()
  const clearAll = () => {
    if (window.confirm('Xoá tất cả sản phẩm khỏi giỏ?')) clear.mutate()
  }
  return (
    <div className="grid gap-8 md:grid-cols-[2fr_1fr]">
      <div>
        <ul aria-label="Sản phẩm trong giỏ">
          {cart.items.map((line) => (
            <CartLineRow key={line.skuId} line={line} />
          ))}
        </ul>
        <Button variant="link" onClick={clearAll} disabled={clear.isPending} className="mt-4">
          Xoá cả giỏ
        </Button>
      </div>
      <aside aria-label="Tóm tắt đơn hàng" className="space-y-4 bg-neutral-50 p-6">
        <OrderTotals subtotal={cart.subtotal} shippingFee={cart.shippingFee} total={cart.total} />
        {cart.canCheckout ? (
          <ButtonLink to="/thanh-toan" size="block">
            Thanh toán
          </ButtonLink>
        ) : (
          <>
            <Button size="block" disabled aria-describedby="checkout-blocked">
              Thanh toán
            </Button>
            <p id="checkout-blocked" className="text-sm text-neutral-600">
              Hãy xử lý các sản phẩm có cảnh báo trước khi thanh toán.
            </p>
          </>
        )}
      </aside>
    </div>
  )
}
