import { ButtonLink } from '@/components/ui/button-link.tsx'
import { Button } from '@/components/ui/button.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import {
  CartLineRow,
  OrderTotals,
  useCart,
  useCartMutations,
  type Cart,
} from '@/features/cart/index.ts'
import { productListPath } from '@/features/catalog/index.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

// Màn hẹp: nút thanh toán dính đáy màn hình; `data-buy-bar` để khung trang chừa chỗ bên dưới
const PAY_BAR =
  'max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-10 max-lg:border-t max-lg:border-neutral-200 max-lg:bg-white max-lg:px-6 max-lg:py-3'

const NOTE = 'rounded-lg bg-neutral-100 px-6 py-4 text-sm font-medium'

/** Trang giỏ hàng (WEB-09): `/gio-hang`. */
export function CartPage() {
  const cart = useCart()

  if (cart.isPending) return <LoadingMessage what="giỏ hàng" />
  if (cart.isError) return <ErrorMessage what="giỏ hàng" error={cart.error} />
  const { items, adjustments = [] } = cart.data
  return (
    <section className="mx-auto max-w-[1100px] space-y-6 lg:pt-3">
      <title>Giỏ hàng | Stride</title>
      {adjustments.length > 0 && (
        <p role="status" className={NOTE}>
          Đã gộp giỏ tạm vào giỏ của bạn. Một số sản phẩm không thêm được đủ số lượng vì hết hàng,
          ngừng bán hoặc vượt giới hạn của giỏ.
        </p>
      )}
      {items.length === 0 ? <EmptyCart /> : <CartBody cart={cart.data} />}
    </section>
  )
}

function EmptyCart() {
  return (
    <div className="space-y-6 border-b border-neutral-200 pb-15">
      <h1 className="text-2xl font-medium">Giỏ hàng</h1>
      <p>Giỏ hàng của bạn đang trống.</p>
      <ButtonLink to={productListPath()}>Tiếp tục mua sắm</ButtonLink>
    </div>
  )
}

function CartBody({ cart }: { cart: Cart }) {
  const { clear } = useCartMutations()
  const clearAll = () => {
    if (window.confirm('Xoá tất cả sản phẩm khỏi giỏ?')) clear.mutate()
  }
  return (
    <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_22.5rem] lg:gap-15">
      <div className="space-y-6">
        {/* Ngưỡng miễn phí là cấu hình ở server (BR-07), nên chỉ báo khi API đã tính phí bằng 0 */}
        {cart.shippingFee === 0 && (
          <p className={NOTE}>
            Đơn của bạn được miễn phí giao hàng.
            <span aria-hidden="true" className="mt-3 block h-1 rounded-full bg-success" />
          </p>
        )}
        <div>
          <h1 className="text-2xl font-medium">Giỏ hàng</h1>
          <p className="text-neutral-500 lg:hidden">
            {cart.itemCount} sản phẩm · {formatVnd(cart.total)}
          </p>
        </div>
        <ul aria-label="Sản phẩm trong giỏ">
          {cart.items.map((line) => (
            <CartLineRow key={line.skuId} line={line} />
          ))}
        </ul>
        <Button variant="link" onClick={clearAll} disabled={clear.isPending}>
          Xoá cả giỏ
        </Button>
      </div>
      <aside aria-labelledby="cart-summary-title" className="space-y-6 lg:sticky lg:top-6 lg:pt-21">
        <h2 id="cart-summary-title" className="text-2xl font-medium">
          Tóm tắt đơn
        </h2>
        <OrderTotals subtotal={cart.subtotal} shippingFee={cart.shippingFee} total={cart.total} />
        {cart.canCheckout ? (
          <div data-buy-bar="" className={PAY_BAR}>
            <ButtonLink to="/thanh-toan" size="block">
              Thanh toán
              <span className="lg:hidden">&nbsp;· {formatVnd(cart.total)}</span>
            </ButtonLink>
          </div>
        ) : (
          <>
            <Button size="block" disabled aria-describedby="checkout-blocked">
              Thanh toán
            </Button>
            <p id="checkout-blocked" className="text-sm text-danger">
              Hãy xử lý các sản phẩm có cảnh báo trước khi thanh toán.
            </p>
          </>
        )}
        <p className="text-center text-sm text-neutral-500">
          Giá và tồn kho được kiểm tra lại khi bạn đặt hàng.
        </p>
      </aside>
    </div>
  )
}
