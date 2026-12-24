import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'
import { ButtonLink } from '@/components/actions/button-link.tsx'
import { TextButton } from '@/components/actions/text-button.tsx'
import { LoadingMessage } from '@/components/feedback/loading-message.tsx'
import { Sheet } from '@/components/overlays/sheet.tsx'
import { useShownCart } from '@/features/cart/api/use-cart.ts'
import { formatVnd } from '@/utils/format-vnd.ts'
import { CartLineRow } from './cart-line-row.tsx'
import { PairSuggestions } from './pair-suggestions.tsx'

/** Ngăn kéo "Đã thêm vào giỏ", mở ngay sau khi thêm (FR-CART-04, FR-CART-08). */
export function CartDrawer({ onClose }: { onClose: () => void }) {
  const cart = useShownCart().data
  // Bấm một liên kết trong ngăn (kể cả gợi ý) thì đóng ngăn
  const { pathname } = useLocation()
  const [opened] = useState(pathname)
  useEffect(() => {
    if (pathname !== opened) onClose()
  }, [pathname, opened, onClose])

  return (
    <Sheet
      title="Đã thêm vào giỏ"
      onClose={onClose}
      footer={
        cart && (
          <div className="space-y-3">
            <p className="flex justify-between text-sm font-bold">
              <span>Tạm tính · {cart.itemCount} món</span>
              <span>{formatVnd(cart.subtotal)}</span>
            </p>
            <ButtonLink to="/thanh-toan" size="block">
              Thanh toán
            </ButtonLink>
            <div className="flex justify-between text-sm">
              <ButtonLink to="/gio-hang" variant="link">
                Xem giỏ hàng
              </ButtonLink>
              <TextButton tone="underline" onClick={onClose}>
                Tiếp tục mua sắm
              </TextButton>
            </div>
          </div>
        )
      }
    >
      {cart === undefined ? (
        <LoadingMessage what="giỏ hàng" />
      ) : (
        <>
          <ul aria-label="Vừa thêm vào giỏ">
            {cart.items.map((line) => (
              <CartLineRow key={line.skuId} line={line} compact />
            ))}
          </ul>
          <PairSuggestions lines={cart.items} />
        </>
      )}
    </Sheet>
  )
}
