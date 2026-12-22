import { Link, Navigate, useLocation } from 'react-router'
import type { Cart } from '../api/cart.ts'
import { CartLineItem } from '../components/cart/cart-line.tsx'
import { ErrorMessage } from '../components/ui/error-message.tsx'
import { OrderSummary } from '../components/cart/order-summary.tsx'
import { useCart, useCartMutations } from '../hooks/use-cart.ts'
import { useSession } from '../hooks/use-session.ts'
import { productListPath } from '../lib/catalog-links.ts'

/** Trang giỏ hàng (WEB-09): `/gio-hang`. */
export function CartPage() {
  const { user, isPending } = useSession()
  const location = useLocation()
  const cart = useCart()

  if (isPending) return <p>Đang tải…</p>
  if (user === null) {
    return <Navigate to={`/dang-nhap?tiep=${encodeURIComponent(location.pathname)}`} replace />
  }
  if (cart.isPending) return <p>Đang tải giỏ hàng…</p>
  if (cart.isError) return <ErrorMessage what="giỏ hàng" error={cart.error} />
  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <title>Giỏ hàng | Stride</title>
      <h1 className="text-2xl font-bold">Giỏ hàng</h1>
      {cart.data.items.length === 0 ? <EmptyCart /> : <CartBody cart={cart.data} />}
    </section>
  )
}

function EmptyCart() {
  return (
    <div className="space-y-4">
      <p>Giỏ hàng của bạn đang trống.</p>
      <Link to={productListPath()} className="inline-block bg-neutral-900 px-6 py-3 text-white">
        Tiếp tục mua sắm
      </Link>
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
            <CartLineItem key={line.skuId} line={line} />
          ))}
        </ul>
        <button
          type="button"
          onClick={clearAll}
          disabled={clear.isPending}
          className="mt-4 text-sm underline disabled:opacity-50"
        >
          Xoá cả giỏ
        </button>
      </div>
      <aside aria-label="Tóm tắt đơn hàng" className="space-y-4 bg-neutral-50 p-6">
        <OrderSummary subtotal={cart.subtotal} shippingFee={cart.shippingFee} total={cart.total} />
        {cart.canCheckout ? (
          <Link to="/thanh-toan" className="block bg-neutral-900 py-3 text-center text-white">
            Thanh toán
          </Link>
        ) : (
          <>
            <button
              type="button"
              disabled
              aria-describedby="checkout-blocked"
              className="w-full bg-neutral-900 py-3 text-white opacity-50"
            >
              Thanh toán
            </button>
            <p id="checkout-blocked" className="text-sm text-neutral-600">
              Hãy xử lý các sản phẩm có cảnh báo trước khi thanh toán.
            </p>
          </>
        )}
      </aside>
    </div>
  )
}
