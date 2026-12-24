import type { MouseEvent } from 'react'
import { Button } from '@/components/ui/button.tsx'
import { useAddToCart } from '@/features/cart/hooks/use-add-to-cart.ts'
import { toast } from '@/lib/toast.ts'

/** Phần của phối màu cần để nhắc lại món vừa thêm. */
interface AddedColorway {
  name: string
  price: number
  salePrice: number | null
  images: readonly { url: string }[]
  sizes: readonly { skuId: string; size: string }[]
}

interface AddToCartProps {
  product: { name: string; colorway: AddedColorway }
  skuId: string | null
  /** Chưa chọn size: trang chỉ cho khách chỗ phải chọn. */
  onSizeMissing: () => void
}

/** Nút "Thêm vào giỏ" (WEB-08); thêm được thì toast hiện sản phẩm vừa thêm và lối sang giỏ. */
export function AddToCart({ product, skuId, onSizeMissing }: AddToCartProps) {
  const { add, adding, waiting } = useAddToCart()
  const { name, colorway } = product

  const onClick = (event: MouseEvent) => {
    if (skuId === null) return onSizeMissing()
    // detail = 0 là bấm bằng bàn phím
    const byKeyboard = event.detail === 0
    const size = colorway.sizes.find((option) => option.skuId === skuId)?.size ?? ''
    add(skuId, () =>
      toast('Đã thêm vào giỏ', {
        product: {
          name,
          variant: `${colorway.name} · Size ${size}`,
          price: colorway.salePrice ?? colorway.price,
          imageUrl: colorway.images[0]?.url,
        },
        actions: [
          { label: 'Xem giỏ hàng', to: '/gio-hang' },
          { label: 'Thanh toán', to: '/thanh-toan' },
        ],
        focus: byKeyboard,
      }),
    )
  }

  return (
    <Button size="block" onClick={onClick} disabled={waiting}>
      {adding ? 'Đang thêm…' : 'Thêm vào giỏ'}
    </Button>
  )
}
