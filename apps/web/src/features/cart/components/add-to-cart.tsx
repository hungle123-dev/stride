import { lazy, Suspense, useState } from 'react'
import { Button } from '@/components/actions/button.tsx'
import { Icon } from '@/components/display/icon.tsx'
import { useAddToCart } from '@/features/cart/hooks/use-add-to-cart.ts'

// Ngăn kéo chỉ cần sau khi bấm thêm
const CartDrawer = lazy(() =>
  import('./cart-drawer.tsx').then((module) => ({ default: module.CartDrawer })),
)

/** Nút "Thêm vào giỏ" (WEB-08), dòng báo kết quả và ngăn kéo giỏ. */
export function AddToCart({ skuId }: { skuId: string | null }) {
  const [drawerOpen, setDrawerOpen] = useState(false)
  const { add, adding, waiting, notice } = useAddToCart(skuId, () => setDrawerOpen(true))
  return (
    <div>
      <Button size="block" onClick={add} disabled={waiting} aria-describedby="add-to-cart-notice">
        {adding ? 'Đang thêm…' : 'Thêm vào giỏ'}
        {!adding && <Icon name="bag" className="ml-2 size-5" />}
      </Button>
      <p
        id="add-to-cart-notice"
        aria-live="polite"
        className={`text-sm not-empty:mt-2 ${notice?.tone === 'error' ? 'text-danger' : 'text-success'}`}
      >
        {notice?.text}
      </p>
      {drawerOpen && (
        <Suspense fallback={null}>
          <CartDrawer onClose={() => setDrawerOpen(false)} />
        </Suspense>
      )}
    </div>
  )
}
