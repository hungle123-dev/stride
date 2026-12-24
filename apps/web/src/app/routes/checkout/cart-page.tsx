import { useState } from 'react'
import { ButtonLink } from '@/components/ui/button-link.tsx'
import { Button } from '@/components/ui/button.tsx'
import { ConfirmDialog } from '@/components/ui/confirm-dialog.tsx'
import { ErrorMessage } from '@/components/ui/error-message.tsx'
import { LoadingMessage } from '@/components/ui/loading-message.tsx'
import { StickyBar } from '@/components/ui/sticky-bar.tsx'
import { useSession } from '@/features/auth/index.ts'
import {
  CartAdjustments,
  CartLineRow,
  OrderTotals,
  useShoppingCart,
  useShoppingCartMutations,
  type Cart,
} from '@/features/cart/index.ts'
import { productListPath } from '@/features/catalog/index.ts'
import { toast } from '@/lib/toast.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

const NOTE = 'rounded-lg bg-neutral-100 px-6 py-4 text-sm font-medium'

/** Trang giỏ hàng (WEB-09): `/gio-hang`; chưa đăng nhập thì hiện giỏ tạm (UX-01). */
export function CartPage() {
  const cart = useShoppingCart()

  if (cart.isPending) return <LoadingMessage what="giỏ hàng" />
  if (cart.isError) return <ErrorMessage what="giỏ hàng" error={cart.error} />
  return (
    <section className="mx-auto max-w-[1100px] space-y-6 lg:pt-3">
      <title>Giỏ hàng | Stride</title>
      <CartAdjustments cart={cart.data} />
      {cart.data.items.length === 0 ? <EmptyCart /> : <CartBody cart={cart.data} />}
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
  const { clear } = useShoppingCartMutations()
  const [confirming, setConfirming] = useState(false)
  const showError = () => toast('Chưa xoá được giỏ hàng. Hãy thử lại.', { tone: 'error' })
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
        <Button variant="link" onClick={() => setConfirming(true)} disabled={clear.isPending}>
          Xoá cả giỏ
        </Button>
        {confirming && (
          <ConfirmDialog
            title="Xoá cả giỏ hàng?"
            text={`Cả ${cart.itemCount} sản phẩm sẽ bị bỏ khỏi giỏ.`}
            confirmLabel="Xoá hết"
            onConfirm={() => clear.mutate(undefined, { onError: showError })}
            onClose={() => setConfirming(false)}
          />
        )}
      </div>
      <PaySummary cart={cart} />
    </div>
  )
}

function PaySummary({ cart }: { cart: Cart }) {
  const { user } = useSession()
  return (
    <aside
      aria-labelledby="cart-summary-title"
      className="space-y-6 lg:sticky lg:top-[calc(var(--sticky-top)+1.5rem)] lg:pt-21"
    >
      <h2 id="cart-summary-title" className="text-2xl font-medium">
        Tóm tắt đơn
      </h2>
      <OrderTotals subtotal={cart.subtotal} shippingFee={cart.shippingFee} total={cart.total} />
      {cart.canCheckout ? (
        <StickyBar>
          <ButtonLink to="/thanh-toan" size="block">
            Thanh toán
            <span className="lg:hidden">&nbsp;· {formatVnd(cart.total)}</span>
          </ButtonLink>
        </StickyBar>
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
      {user === null && (
        <p className="text-center text-sm">
          Bước sau bạn sẽ đăng nhập hoặc tạo tài khoản. Giỏ hàng được giữ nguyên.
        </p>
      )}
      <p className="text-center text-sm text-neutral-500">
        Giá và tồn kho được kiểm tra lại khi bạn đặt hàng.
      </p>
    </aside>
  )
}
