import { lazy, Suspense, type ComponentProps } from 'react'

// Chỉ cần khi có size hết hàng, và nằm dưới nút mua: tải riêng, không vào JS tải ngay (WEB-13)
const Alert = lazy(async () => ({ default: (await import('./stock-alert.tsx')).StockAlert }))

export function StockAlert(props: ComponentProps<typeof Alert>) {
  return (
    // Giữ chỗ đúng chiều cao nút, để phần bên dưới không nhảy khi tải xong
    <Suspense fallback={props.sizes.length > 0 && <div className="min-h-11" />}>
      <Alert {...props} />
    </Suspense>
  )
}
