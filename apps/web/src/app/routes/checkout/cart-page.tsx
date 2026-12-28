import { useState } from 'react'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { Button } from '@/components/actions/button.tsx'
import { Steps } from '@/components/display/steps.tsx'
import { StickyBar } from '@/components/display/sticky-bar.tsx'
import { EmptyState } from '@/components/feedback/empty-state.tsx'
import { ErrorMessage } from '@/components/feedback/error-message.tsx'
import { FormAlert } from '@/components/feedback/form-alert.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { BackLink } from '@/components/navigation/back-link.tsx'
import { ConfirmDialog } from '@/components/overlays/confirm-dialog.tsx'
import {
  CartLineRow,
  MergeNotice,
  OrderSummary,
  useCartMutations,
  useQuote,
  useShownCart,
  type Cart,
} from '@/features/cart/index.ts'
import { productListPath } from '@/features/catalog/index.ts'
import { formatVnd } from '@/utils/format-vnd.ts'

/** Trang giỏ hàng (WEB-09): `/gio-hang`, xem được cả khi chưa đăng nhập (FR-CART-07). */
export function CartPage() {
  const cart = useShownCart()

  // Giỏ tạm đổi khoá query theo từng dòng: lỗi thì mất dữ liệu, nên nhớ giỏ xem được gần nhất
  const [last, setLast] = useState(cart.data)
  if (cart.data && cart.data !== last) setLast(cart.data)

  if (!last) {
    if (cart.isError) return <ErrorMessage what="giỏ hàng" error={cart.error} />
    return <LoadingMessage what="giỏ hàng" />
  }
  return (
    <section className="space-y-6">
      <title>Giỏ hàng | Stride</title>
      <Steps current={1} />
      <MergeNotice />
      {cart.isError && <ErrorMessage what="giỏ hàng" error={cart.error} />}
      {last.items.length === 0 ? <EmptyCart /> : <CartBody cart={last} />}
    </section>
  )
}

function EmptyCart() {
  return (
    <div className="space-y-6">
      <h1 className="text-4xl font-semibold">Giỏ hàng</h1>
      <EmptyState icon="bag" title="Giỏ hàng của bạn đang trống">
        <ButtonLink to={productListPath()}>Tiếp tục mua sắm</ButtonLink>
      </EmptyState>
    </div>
  )
}

function CartBody({ cart }: { cart: Cart }) {
  const { clear } = useCartMutations()
  const quote = useQuote(cart)
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,1fr)_32rem] lg:gap-18">
      <div>
        <h1 className="text-4xl font-semibold">Giỏ hàng ({cart.itemCount})</h1>
        <ul aria-label="Sản phẩm trong giỏ">
          {cart.items.map((line) => (
            <CartLineRow key={line.skuId} line={line} />
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-between gap-4 py-5">
          <BackLink to={productListPath()} label="Tiếp tục mua sắm" />
          <Button variant="link" onClick={() => setConfirming(true)} disabled={clear.isPending}>
            Xoá cả giỏ
          </Button>
        </div>
        {confirming && (
          <ConfirmDialog
            title="Xoá cả giỏ hàng?"
            description={`Bạn sẽ xoá ${cart.itemCount} sản phẩm khỏi giỏ hàng.`}
            action="Xoá tất cả"
            destructive
            onClose={() => setConfirming(false)}
            onConfirm={() => clear.mutate()}
          />
        )}
        <FormAlert message={clear.isError ? 'Không xoá được giỏ hàng. Hãy thử lại.' : undefined} />
      </div>
      <OrderSummary cart={cart} quote={quote}>
        <CheckoutButton cart={cart} total={quote.data?.total ?? cart.total} />
      </OrderSummary>
    </div>
  )
}

function CheckoutButton({ cart, total }: { cart: Cart; total: number }) {
  if (!cart.canCheckout) {
    return (
      <>
        <Button size="block" disabled aria-describedby="checkout-blocked">
          Thanh toán
        </Button>
        <p id="checkout-blocked" className="text-sm text-danger">
          Hãy xử lý các sản phẩm có cảnh báo trước khi thanh toán.
        </p>
      </>
    )
  }
  return (
    <StickyBar>
      <ButtonLink to="/thanh-toan" size="block">
        Thanh toán
        <span className="lg:hidden">&nbsp;· {formatVnd(total)}</span>
      </ButtonLink>
    </StickyBar>
  )
}
