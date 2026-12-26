import { lazy, Suspense, type ComponentProps } from 'react'

// Chỉ sản phẩm đang có đợt mở bán mới cần khung mua: tải riêng, không vào JS tải ngay (WEB-13)
const Panel = lazy(async () => ({ default: (await import('./drop-buy.tsx')).DropBuy }))

export function DropBuy(props: ComponentProps<typeof Panel>) {
  return (
    <Suspense fallback={null}>
      <Panel {...props} />
    </Suspense>
  )
}
