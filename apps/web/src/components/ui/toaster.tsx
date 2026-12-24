import { useToast } from '@/lib/toast.ts'
import { ToastCard } from './toast-card.tsx'

/**
 * Nơi hiện toast, đặt một lần ở gốc ứng dụng. Vùng `aria-live` luôn có sẵn trong trang, vì trình đọc
 * màn hình chỉ đọc vùng đã có lúc nội dung đổi. Nằm ở trên: đáy màn hẹp là thanh mua hàng.
 */
export function Toaster() {
  const item = useToast()
  return (
    <section
      aria-label="Thông báo"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-4 top-18 z-50 sm:right-6 sm:left-auto sm:w-96 lg:top-26 lg:right-12"
    >
      {item && <ToastCard key={item.id} item={item} />}
    </section>
  )
}
